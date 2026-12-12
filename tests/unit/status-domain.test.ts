import { describe, expect, it } from "vitest";
import {
  isReminderDue,
  isRepaired,
  nextTaskState,
  planSetStatus,
  shouldAutoClear,
  shouldSendReminder,
  TransitionError,
  type OpenEpisode,
} from "@/server/domain/status";

const t0 = new Date("2026-01-01T10:00:00Z");
const at = (min: number) => new Date(t0.getTime() + min * 60_000);
const ep = (status: "yellow" | "red", reminderSentAt: Date | null = null): OpenEpisode => ({
  id: "e1",
  status,
  startedAt: t0,
  reminderSentAt,
});
const timers = { yellowAutoClearMinutes: 10, redReminderMinutes: 20 };
const allow = { allowRed: true };

const errCode = (fn: () => unknown) => {
  try {
    fn();
    return "ok";
  } catch (e) {
    return e instanceof TransitionError ? e.code : "other";
  }
};

describe("planSetStatus", () => {
  it("green → yellow opens a yellow episode", () => {
    expect(planSetStatus(allow, null, "yellow")).toEqual({
      kind: "change",
      status: "yellow",
      close: null,
      open: "yellow",
    });
  });
  it("green → red opens red directly when allowed", () => {
    expect(planSetStatus(allow, null, "red")).toMatchObject({ status: "red", close: null, open: "red" });
  });
  it("yellow → red closes yellow as escalated", () => {
    expect(planSetStatus(allow, ep("yellow"), "red")).toMatchObject({
      close: { episodeId: "e1", endReason: "escalated" },
      open: "red",
    });
  });
  it("→ green closes as manual", () => {
    expect(planSetStatus(allow, ep("red"), "green")).toMatchObject({
      status: "green",
      close: { endReason: "manual" },
      open: null,
    });
    expect(planSetStatus(allow, ep("yellow"), "green")).toMatchObject({ close: { endReason: "manual" } });
  });
  it("same status is a no-op (one open episode per child)", () => {
    expect(planSetStatus(allow, null, "green").kind).toBe("noop");
    expect(planSetStatus(allow, ep("yellow"), "yellow").kind).toBe("noop");
    expect(planSetStatus(allow, ep("red"), "red").kind).toBe("noop");
  });
  it("rejects red when allowRed is false", () => {
    expect(errCode(() => planSetStatus({ allowRed: false }, null, "red"))).toBe("red_not_allowed");
    expect(errCode(() => planSetStatus({ allowRed: false }, ep("yellow"), "red"))).toBe("red_not_allowed");
    // yellow and green still work
    expect(planSetStatus({ allowRed: false }, null, "yellow").kind).toBe("change");
  });
  it("rejects red → yellow (not in the state machine)", () => {
    expect(errCode(() => planSetStatus(allow, ep("red"), "yellow"))).toBe("invalid");
  });
});

describe("timers", () => {
  it("yellow auto-clears after yellowAutoClearMinutes", () => {
    expect(shouldAutoClear(ep("yellow"), timers, at(9.9))).toBe(false);
    expect(shouldAutoClear(ep("yellow"), timers, at(10))).toBe(true);
  });
  it("red never auto-clears", () => {
    expect(shouldAutoClear(ep("red"), timers, at(1000))).toBe(false);
  });
  it("red reminder fires once after redReminderMinutes", () => {
    expect(shouldSendReminder(ep("red"), timers, at(19))).toBe(false);
    expect(shouldSendReminder(ep("red"), timers, at(20))).toBe(true);
    expect(shouldSendReminder(ep("red", at(20)), timers, at(30))).toBe(false);
    expect(isReminderDue(ep("red", at(20)), timers, at(30))).toBe(true);
    expect(shouldSendReminder(ep("yellow"), timers, at(30))).toBe(false);
  });
});

describe("repair", () => {
  it("is repaired only when there are tasks and all are approved", () => {
    expect(isRepaired([])).toBe(false);
    expect(isRepaired([{ state: "approved" }, { state: "pending_approval" }])).toBe(false);
    expect(isRepaired([{ state: "approved" }, { state: "approved" }])).toBe(true);
  });

  const open = { status: "red" as const, open: true };
  it("task state machine", () => {
    expect(nextTaskState("todo", "mark_done", open)).toBe("pending_approval");
    expect(nextTaskState("pending_approval", "mark_done", open)).toBeNull();
    expect(nextTaskState("pending_approval", "approve", open)).toBe("approved");
    expect(nextTaskState("todo", "approve", open)).toBe("approved");
    expect(nextTaskState("approved", "approve", open)).toBeNull();
    expect(nextTaskState("pending_approval", "reject", open)).toBe("todo");
    expect(errCode(() => nextTaskState("approved", "reject", open))).toBe("invalid");
  });
  it("tasks of closed or non-red episodes cannot change", () => {
    expect(errCode(() => nextTaskState("todo", "mark_done", { status: "red", open: false }))).toBe(
      "episode_closed",
    );
    expect(errCode(() => nextTaskState("todo", "mark_done", { status: "yellow", open: true }))).toBe(
      "episode_closed",
    );
  });
});
