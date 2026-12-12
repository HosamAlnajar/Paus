import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import type { TaskTemplateInput } from "@/lib/validation";
import { publish } from "../events";
import {
  isRepaired,
  nextTaskState,
  TransitionError,
  type EpisodeStatus,
  type TaskAction,
  type TaskState,
} from "../domain/status";
import { publishChildUpdated } from "./snapshot-service";

// ───── Task templates (per family, soft delete) ─────

export async function listTaskTemplates(familyId: string) {
  return db.taskTemplate.findMany({
    where: { familyId, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

async function ownTemplate(familyId: string, id: string) {
  const tpl = await db.taskTemplate.findFirst({ where: { id, familyId, isActive: true } });
  if (!tpl) throw new AppError("not_found");
  return tpl;
}

export async function createTaskTemplate(familyId: string, input: TaskTemplateInput) {
  const last = await db.taskTemplate.findFirst({
    where: { familyId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  return db.taskTemplate.create({
    data: { familyId, title: input.title, icon: input.icon, sortOrder: (last?.sortOrder ?? -1) + 1 },
  });
}

export async function updateTaskTemplate(familyId: string, id: string, input: TaskTemplateInput) {
  await ownTemplate(familyId, id);
  return db.taskTemplate.update({ where: { id }, data: { title: input.title, icon: input.icon } });
}

export async function deleteTaskTemplate(familyId: string, id: string) {
  await ownTemplate(familyId, id);
  await db.taskTemplate.update({ where: { id }, data: { isActive: false } });
}

export async function reorderTaskTemplates(familyId: string, ids: string[]) {
  const active = await listTaskTemplates(familyId);
  const own = new Set(active.map((t) => t.id));
  if (ids.length !== own.size || new Set(ids).size !== ids.length || !ids.every((id) => own.has(id))) {
    throw new AppError("invalid");
  }
  await db.$transaction(
    ids.map((id, i) => db.taskTemplate.update({ where: { id }, data: { sortOrder: i } })),
  );
}

// ───── Episode tasks (repair) ─────

type TaskOutcome = { changed: boolean; childId: string; repaired: boolean };

async function transitionTask(
  familyId: string,
  taskId: string,
  action: TaskAction,
  userId: string | null,
  now: Date,
): Promise<TaskOutcome & { title: string; childName: string }> {
  const out = await db
    .$transaction(async (tx) => {
      const task = await tx.episodeTask.findFirst({
        where: { id: taskId, episode: { child: { familyId } } },
        include: { episode: { include: { child: { select: { id: true, displayName: true } } } } },
      });
      if (!task) throw new AppError("not_found");
      const ep = task.episode;
      const next = nextTaskState(task.state as TaskState, action, {
        status: ep.status as EpisodeStatus,
        open: ep.endedAt === null,
      });
      const base = { childId: ep.child.id, title: task.title, childName: ep.child.displayName };
      if (next === null) return { ...base, changed: false, repaired: false };

      const updated = await tx.episodeTask.updateMany({
        where: { id: task.id, state: task.state },
        data: {
          state: next,
          ...(action === "mark_done" ? { markedDoneAt: now } : {}),
          ...(action === "approve" ? { approvedAt: now, approvedById: userId } : {}),
          ...(action === "reject" ? { markedDoneAt: null } : {}),
        },
      });
      if (updated.count !== 1) return { ...base, changed: false, repaired: false };

      let repaired = false;
      if (action === "approve") {
        const tasks = await tx.episodeTask.findMany({
          where: { episodeId: ep.id },
          select: { state: true },
        });
        if (isRepaired(tasks.map((t) => ({ state: t.state as TaskState })))) {
          const closed = await tx.episode.updateMany({
            where: { id: ep.id, endedAt: null },
            data: { endedAt: now, endedById: userId, endReason: "repaired" },
          });
          if (closed.count === 1) {
            await tx.child.update({ where: { id: ep.child.id }, data: { currentStatus: "green" } });
            repaired = true;
          }
        }
      }
      return { ...base, changed: true, repaired };
    })
    .catch((e: unknown) => {
      if (e instanceof TransitionError) throw new AppError(e.code);
      throw e;
    });
  return out;
}

/** Display: child taps "Klar!" (todo → pending_approval). Only for open red episodes. */
export async function markTaskDone(familyId: string, taskId: string, now = new Date()) {
  const r = await transitionTask(familyId, taskId, "mark_done", null, now);
  if (r.changed) {
    publish(familyId, {
      type: "task.pending",
      guardian: { childId: r.childId, taskId, title: r.title, childName: r.childName },
    });
    await publishChildUpdated(familyId, r.childId);
  }
  return r;
}

/** Guardian approves; when every task is approved the child returns to green ("repaired"). */
export async function approveTask(familyId: string, userId: string, taskId: string, now = new Date()) {
  const r = await transitionTask(familyId, taskId, "approve", userId, now);
  if (r.changed) {
    if (r.repaired) {
      publish(familyId, { type: "episode.repaired", data: { childId: r.childId } });
    }
    await publishChildUpdated(familyId, r.childId);
  }
  return r;
}

/** Guardian: "Inte än" (pending_approval → todo). */
export async function rejectTask(familyId: string, userId: string, taskId: string, now = new Date()) {
  const r = await transitionTask(familyId, taskId, "reject", userId, now);
  if (r.changed) await publishChildUpdated(familyId, r.childId);
  return r;
}
