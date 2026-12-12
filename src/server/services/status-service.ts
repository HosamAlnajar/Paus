import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import { publish } from "../events";
import {
  planSetStatus,
  shouldAutoClear,
  shouldSendReminder,
  TransitionError,
  type EpisodeStatus,
  type OpenEpisode,
  type Status,
} from "../domain/status";
import { publishChildUpdated } from "./snapshot-service";

export type SetStatusArgs = {
  childId: string;
  status: Status;
  taskTemplateIds?: string[];
  note?: string | null;
};

function toOpen(e: { id: string; status: string; startedAt: Date; reminderSentAt: Date | null }) {
  return {
    id: e.id,
    status: e.status as EpisodeStatus,
    startedAt: e.startedAt,
    reminderSentAt: e.reminderSentAt,
  } satisfies OpenEpisode;
}

function rethrow(e: unknown): never {
  if (e instanceof TransitionError) throw new AppError(e.code);
  throw e;
}

/** The only entry point for guardian status transitions (PROJECT_SPEC §5). */
export async function setStatus(
  familyId: string,
  userId: string,
  args: SetStatusArgs,
  now = new Date(),
): Promise<{ changed: boolean }> {
  const result = await db
    .$transaction(async (tx) => {
      const child = await tx.child.findFirst({ where: { id: args.childId, familyId } });
      if (!child) throw new AppError("not_found");
      const openRow = await tx.episode.findFirst({
        where: { childId: child.id, endedAt: null },
        orderBy: { startedAt: "desc" },
      });
      const plan = planSetStatus(child, openRow ? toOpen(openRow) : null, args.status);
      if (plan.kind === "noop") return { changed: false };

      // Tasks/note only apply when opening a red episode.
      let templates: { id: string; title: string; icon: string }[] = [];
      if (plan.open === "red" && args.taskTemplateIds?.length) {
        const ids = [...new Set(args.taskTemplateIds)];
        templates = await tx.taskTemplate.findMany({
          where: { id: { in: ids }, familyId, isActive: true },
          select: { id: true, title: true, icon: true },
        });
        if (templates.length !== ids.length) throw new AppError("not_found");
        // keep the guardian's order
        templates.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
      }

      if (plan.close) {
        const closed = await tx.episode.updateMany({
          where: { id: plan.close.episodeId, endedAt: null },
          data: { endedAt: now, endedById: userId, endReason: plan.close.endReason },
        });
        if (closed.count !== 1) throw new AppError("episode_closed");
      }
      if (plan.open) {
        await tx.episode.create({
          data: {
            childId: child.id,
            status: plan.open,
            note: args.note ?? null,
            startedById: userId,
            startedAt: now,
            tasks: {
              create: templates.map((t, i) => ({
                templateId: t.id,
                title: t.title,
                icon: t.icon,
                sortOrder: i,
              })),
            },
          },
        });
      }
      await tx.child.update({ where: { id: child.id }, data: { currentStatus: plan.status } });
      return { changed: true };
    })
    .catch(rethrow);

  if (result.changed) await publishChildUpdated(familyId, args.childId);
  return result;
}

/**
 * Undo of a manual "Avsluta": reopens an episode that was closed manually within the last
 * `windowMs`, provided the child has not got a newer episode since.
 */
export async function reopenEpisode(
  familyId: string,
  episodeId: string,
  now = new Date(),
  windowMs = 15_000,
) {
  const childId = await db.$transaction(async (tx) => {
    const ep = await tx.episode.findFirst({
      where: { id: episodeId, child: { familyId } },
    });
    if (!ep || !ep.endedAt || ep.endReason !== "manual") throw new AppError("invalid");
    if (now.getTime() - ep.endedAt.getTime() > windowMs) throw new AppError("invalid");
    const newer = await tx.episode.count({
      where: { childId: ep.childId, OR: [{ endedAt: null }, { startedAt: { gt: ep.startedAt } }] },
    });
    if (newer > 0) throw new AppError("invalid");
    await tx.episode.update({
      where: { id: ep.id },
      data: { endedAt: null, endedById: null, endReason: null },
    });
    await tx.child.update({ where: { id: ep.childId }, data: { currentStatus: ep.status } });
    return ep.childId;
  });
  await publishChildUpdated(familyId, childId);
}

/**
 * Idempotent timer pass (rules 3 & 4). Called every 30 s by the scheduler and lazily whenever
 * status is read. Without `familyId` it processes all families.
 */
export async function applyTimeouts(familyId?: string, now = new Date()) {
  const open = await db.episode.findMany({
    where: { endedAt: null, ...(familyId ? { child: { familyId } } : {}) },
    include: {
      child: {
        select: {
          id: true,
          familyId: true,
          family: { select: { yellowAutoClearMinutes: true, redReminderMinutes: true } },
        },
      },
    },
  });

  for (const ep of open) {
    const timers = ep.child.family;
    const o = toOpen(ep);
    if (shouldAutoClear(o, timers, now)) {
      const cleared = await db.$transaction(async (tx) => {
        const res = await tx.episode.updateMany({
          where: { id: ep.id, endedAt: null },
          data: { endedAt: now, endedById: null, endReason: "auto_timeout" },
        });
        if (res.count !== 1) return false;
        await tx.child.update({ where: { id: ep.childId }, data: { currentStatus: "green" } });
        return true;
      });
      if (cleared) await publishChildUpdated(ep.child.familyId, ep.childId);
    } else if (shouldSendReminder(o, timers, now)) {
      const res = await db.episode.updateMany({
        where: { id: ep.id, endedAt: null, reminderSentAt: null },
        data: { reminderSentAt: now },
      });
      if (res.count === 1) {
        publish(ep.child.familyId, {
          type: "episode.reminder",
          guardian: { childId: ep.childId, minutes: timers.redReminderMinutes },
        });
        await publishChildUpdated(ep.child.familyId, ep.childId);
      }
    }
  }
}
