import "server-only";
import { db } from "../db";
import { publish } from "../events";
import type { AvatarColor, Status, TaskState, Theme } from "@/lib/constants";
import type {
  DisplayChild,
  DisplaySnapshot,
  GuardianChild,
  GuardianSnapshot,
} from "@/lib/snapshot-types";

const childInclude = {
  episodes: {
    where: { endedAt: null },
    orderBy: { startedAt: "desc" as const },
    take: 1,
    include: { tasks: { orderBy: { sortOrder: "asc" as const } } },
  },
};

type LoadedChild = NonNullable<Awaited<ReturnType<typeof loadChild>>>;

function loadChild(familyId: string, childId: string) {
  return db.child.findFirst({ where: { id: childId, familyId }, include: childInclude });
}

function loadChildren(familyId: string) {
  return db.child.findMany({
    where: { familyId },
    include: childInclude,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export function toDisplayChild(c: LoadedChild): DisplayChild {
  const episode = c.episodes[0];
  return {
    id: c.id,
    displayName: c.displayName,
    avatarEmoji: c.avatarEmoji,
    avatarColor: c.avatarColor as AvatarColor,
    theme: c.theme as Theme,
    lowStimulation: c.lowStimulation,
    status: c.currentStatus as Status,
    starCount: c.starCount,
    tasks:
      episode?.status === "red"
        ? episode.tasks.map((t) => ({
            id: t.id,
            title: t.title,
            icon: t.icon,
            state: t.state as TaskState,
          }))
        : [],
  };
}

async function guardianNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const users = await db.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
  return new Map(users.map((u) => [u.id, u.name]));
}

function toGuardianChild(
  c: LoadedChild,
  names: Map<string, string>,
  redReminderMinutes: number,
  now: Date,
): GuardianChild {
  const episode = c.episodes[0];
  const base = toDisplayChild(c);
  return {
    ...base,
    allowRed: c.allowRed,
    birthYear: c.birthYear,
    pendingCount: base.tasks.filter((t) => t.state === "pending_approval").length,
    episode: episode
      ? {
          id: episode.id,
          status: episode.status as "yellow" | "red",
          startedAt: episode.startedAt.toISOString(),
          note: episode.note,
          startedByName: names.get(episode.startedById) ?? null,
          reminderDue:
            episode.status === "red" &&
            now.getTime() - episode.startedAt.getTime() >= redReminderMinutes * 60_000,
        }
      : null,
  };
}

export async function getDisplaySnapshot(
  familyId: string,
  displayId: string,
): Promise<DisplaySnapshot> {
  const family = await db.family.findUniqueOrThrow({ where: { id: familyId } });
  const children = await loadChildren(familyId);
  return { familyName: family.name, displayId, children: children.map(toDisplayChild) };
}

export async function getGuardianSnapshot(
  familyId: string,
  now = new Date(),
): Promise<GuardianSnapshot> {
  const family = await db.family.findUniqueOrThrow({ where: { id: familyId } });
  const children = await loadChildren(familyId);
  const names = await guardianNames(
    children.flatMap((c) => c.episodes.map((e) => e.startedById)),
  );
  return {
    familyName: family.name,
    redReminderMinutes: family.redReminderMinutes,
    children: children.map((c) => toGuardianChild(c, names, family.redReminderMinutes, now)),
  };
}

export async function getGuardianChild(familyId: string, childId: string, now = new Date()) {
  const [family, child] = await Promise.all([
    db.family.findUniqueOrThrow({ where: { id: familyId } }),
    loadChild(familyId, childId),
  ]);
  if (!child) return null;
  const names = await guardianNames(child.episodes.map((e) => e.startedById));
  return toGuardianChild(child, names, family.redReminderMinutes, now);
}

/** Publishes `child.updated` with a full guardian payload and a sanitized display payload. */
export async function publishChildUpdated(familyId: string, childId: string) {
  const family = await db.family.findUnique({ where: { id: familyId } });
  const child = await loadChild(familyId, childId);
  if (!family || !child) return;
  const names = await guardianNames(child.episodes.map((e) => e.startedById));
  publish(familyId, {
    type: "child.updated",
    guardian: { child: toGuardianChild(child, names, family.redReminderMinutes, new Date()) },
    display: { child: toDisplayChild(child) },
  });
}
