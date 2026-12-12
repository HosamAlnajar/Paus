// Pure status/episode transition logic. No Next.js or Prisma imports — see PROJECT_SPEC §5.

export type Status = "green" | "yellow" | "red";
export type EpisodeStatus = Exclude<Status, "green">;
export type EndReason = "manual" | "repaired" | "escalated" | "auto_timeout";
export type TaskState = "todo" | "pending_approval" | "approved";

export type OpenEpisode = {
  id: string;
  status: EpisodeStatus;
  startedAt: Date;
  reminderSentAt: Date | null;
};

export type FamilyTimers = {
  yellowAutoClearMinutes: number;
  redReminderMinutes: number;
};

export class TransitionError extends Error {
  constructor(public readonly code: "red_not_allowed" | "invalid" | "episode_closed") {
    super(code);
    this.name = "TransitionError";
  }
}

export type TransitionPlan =
  | { kind: "noop"; status: Status }
  | {
      kind: "change";
      status: Status;
      close: { episodeId: string; endReason: EndReason } | null;
      open: EpisodeStatus | null;
    };

/**
 * Plans a guardian-initiated status change (rule 1: only guardians call this).
 * - red requires child.allowRed (rule 7)
 * - yellow → red closes yellow as "escalated" (rule 2)
 * - → green closes the open episode as "manual" (rule 2)
 * - red → yellow is not part of the state machine and is rejected
 * - setting the current status again is a no-op (one open episode per child)
 */
export function planSetStatus(
  child: { allowRed: boolean },
  open: OpenEpisode | null,
  target: Status,
): TransitionPlan {
  const current: Status = open?.status ?? "green";
  if (target === "red" && !child.allowRed) throw new TransitionError("red_not_allowed");
  if (target === current) return { kind: "noop", status: current };

  if (target === "green") {
    return {
      kind: "change",
      status: "green",
      close: open ? { episodeId: open.id, endReason: "manual" } : null,
      open: null,
    };
  }
  if (target === "yellow") {
    if (current === "red") throw new TransitionError("invalid");
    return { kind: "change", status: "yellow", close: null, open: "yellow" };
  }
  // target === "red"
  return {
    kind: "change",
    status: "red",
    close: open ? { episodeId: open.id, endReason: "escalated" } : null,
    open: "red",
  };
}

const minutes = (n: number) => n * 60_000;

/** Rule 3: a yellow episode older than yellowAutoClearMinutes returns to green. */
export function shouldAutoClear(open: OpenEpisode, timers: FamilyTimers, now: Date): boolean {
  return (
    open.status === "yellow" &&
    now.getTime() - open.startedAt.getTime() >= minutes(timers.yellowAutoClearMinutes)
  );
}

/** Rule 4: remind once when a red episode is older than redReminderMinutes. Red never auto-ends. */
export function shouldSendReminder(open: OpenEpisode, timers: FamilyTimers, now: Date): boolean {
  return (
    open.status === "red" &&
    open.reminderSentAt === null &&
    now.getTime() - open.startedAt.getTime() >= minutes(timers.redReminderMinutes)
  );
}

/** Whether the reminder threshold has passed (for showing the banner). */
export function isReminderDue(open: OpenEpisode, timers: FamilyTimers, now: Date): boolean {
  return (
    open.status === "red" &&
    now.getTime() - open.startedAt.getTime() >= minutes(timers.redReminderMinutes)
  );
}

/** Rule 5/6: red with tasks ends when all tasks are approved; red without tasks never auto-ends. */
export function isRepaired(tasks: ReadonlyArray<{ state: TaskState }>): boolean {
  return tasks.length > 0 && tasks.every((t) => t.state === "approved");
}

// ───── Episode task transitions ─────

export type TaskAction = "mark_done" | "approve" | "reject";

/**
 * todo → pending_approval (display "Klar!"), pending_approval|todo → approved (guardian),
 * pending_approval → todo ("Inte än"). Only on open red episodes. Returns the new state, or null
 * when the action is a harmless repeat (idempotent).
 */
export function nextTaskState(
  current: TaskState,
  action: TaskAction,
  episode: { status: EpisodeStatus; open: boolean },
): TaskState | null {
  if (!episode.open || episode.status !== "red") throw new TransitionError("episode_closed");
  switch (action) {
    case "mark_done":
      if (current === "todo") return "pending_approval";
      return null;
    case "approve":
      if (current === "approved") return null;
      return "approved";
    case "reject":
      if (current === "pending_approval") return "todo";
      if (current === "todo") return null;
      throw new TransitionError("invalid");
  }
}
