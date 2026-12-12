import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { subscribe } from "@/server/events";
import { applyTimeouts, reopenEpisode, setStatus } from "@/server/services/status-service";
import { approveTask, markTaskDone, rejectTask } from "@/server/services/task-service";
import { giveStar } from "@/server/services/star-service";
import { createChild } from "@/server/services/child-service";
import { getDisplaySnapshot, getGuardianSnapshot } from "@/server/services/snapshot-service";
import { childInput, makeFamily } from "./helpers";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

async function templates(familyId: string, n: number) {
  const list = await db.taskTemplate.findMany({ where: { familyId }, orderBy: { sortOrder: "asc" } });
  return list.slice(0, n).map((t) => t.id);
}

async function openEpisode(childId: string) {
  return db.episode.findFirst({ where: { childId, endedAt: null }, include: { tasks: true } });
}

describe("setStatus", () => {
  it("runs green → yellow → red → green with correct end reasons", async () => {
    const { user, family, child } = await makeFamily();
    await setStatus(family.id, user.id, { childId: child.id, status: "yellow" });
    await setStatus(family.id, user.id, { childId: child.id, status: "red", note: "Slog sin bror" });
    await setStatus(family.id, user.id, { childId: child.id, status: "green" });
    const eps = await db.episode.findMany({ where: { childId: child.id }, orderBy: { startedAt: "asc" } });
    expect(eps.map((e) => [e.status, e.endReason])).toEqual([
      ["yellow", "escalated"],
      ["red", "manual"],
    ]);
    expect((await db.child.findUniqueOrThrow({ where: { id: child.id } })).currentStatus).toBe("green");
  });

  it("keeps at most one open episode per child", async () => {
    const { user, family, child } = await makeFamily();
    await setStatus(family.id, user.id, { childId: child.id, status: "yellow" });
    expect((await setStatus(family.id, user.id, { childId: child.id, status: "yellow" })).changed).toBe(false);
    await setStatus(family.id, user.id, { childId: child.id, status: "red" });
    expect(await db.episode.count({ where: { childId: child.id, endedAt: null } })).toBe(1);
  });

  it("rejects red when not allowed and for other families", async () => {
    const { user, family } = await makeFamily();
    const noRed = await createChild(family.id, childInput({ allowRed: false }));
    expect(await code(setStatus(family.id, user.id, { childId: noRed.id, status: "red" }))).toBe(
      "red_not_allowed",
    );
    const other = await makeFamily("Y");
    expect(await code(setStatus(family.id, user.id, { childId: other.child.id, status: "yellow" }))).toBe(
      "not_found",
    );
  });

  it("copies tasks from the family's templates only", async () => {
    const { user, family, child } = await makeFamily();
    const other = await makeFamily("Y");
    const foreign = await templates(other.family.id, 1);
    expect(
      await code(setStatus(family.id, user.id, { childId: child.id, status: "red", taskTemplateIds: foreign })),
    ).toBe("not_found");
    expect(await openEpisode(child.id)).toBeNull();

    const ids = await templates(family.id, 2);
    await setStatus(family.id, user.id, { childId: child.id, status: "red", taskTemplateIds: ids });
    const ep = await openEpisode(child.id);
    expect(ep?.tasks.map((t) => t.title)).toEqual(["Plocka upp efter dig", "Hjälp till att städa"]);
  });

  it("never sends the private note to displays", async () => {
    const { user, family, child } = await makeFamily();
    const display: unknown[] = [];
    const guardian: unknown[] = [];
    const un1 = subscribe(family.id, { audience: "display", send: (_t, d) => display.push(d) });
    const un2 = subscribe(family.id, { audience: "guardian", send: (_t, d) => guardian.push(d) });
    await setStatus(family.id, user.id, { childId: child.id, status: "red", note: "HEMLIG-ANTECKNING" });
    un1();
    un2();
    expect(JSON.stringify(display)).not.toContain("HEMLIG-ANTECKNING");
    expect(JSON.stringify(guardian)).toContain("HEMLIG-ANTECKNING");
    const snap = await getDisplaySnapshot(family.id, "d1");
    expect(JSON.stringify(snap)).not.toContain("HEMLIG-ANTECKNING");
  });

  it("undo reopens a manually ended episode within the window", async () => {
    const { user, family, child } = await makeFamily();
    const ids = await templates(family.id, 1);
    await setStatus(family.id, user.id, { childId: child.id, status: "red", taskTemplateIds: ids });
    const ep = await openEpisode(child.id);
    await setStatus(family.id, user.id, { childId: child.id, status: "green" });
    await reopenEpisode(family.id, ep!.id);
    expect((await openEpisode(child.id))?.id).toBe(ep!.id);
    expect((await db.child.findUniqueOrThrow({ where: { id: child.id } })).currentStatus).toBe("red");
    // too late
    await setStatus(family.id, user.id, { childId: child.id, status: "green" });
    expect(await code(reopenEpisode(family.id, ep!.id, new Date(Date.now() + 60_000)))).toBe("invalid");
  });
});

describe("applyTimeouts", () => {
  it("returns yellow to green after the configured time (time mocked)", async () => {
    const { user, family, child } = await makeFamily();
    const start = new Date("2026-03-01T10:00:00Z");
    await setStatus(family.id, user.id, { childId: child.id, status: "yellow" }, start);
    await applyTimeouts(family.id, new Date(start.getTime() + 9 * 60_000));
    expect((await db.child.findUniqueOrThrow({ where: { id: child.id } })).currentStatus).toBe("yellow");
    await applyTimeouts(family.id, new Date(start.getTime() + 10 * 60_000));
    expect((await db.child.findUniqueOrThrow({ where: { id: child.id } })).currentStatus).toBe("green");
    const ep = await db.episode.findFirstOrThrow({ where: { childId: child.id } });
    expect(ep.endReason).toBe("auto_timeout");
    expect(ep.endedById).toBeNull();
  });

  it("emits one red reminder to guardians only and never ends red", async () => {
    const { user, family, child } = await makeFamily();
    await db.family.update({ where: { id: family.id }, data: { redReminderMinutes: 5 } });
    const start = new Date("2026-03-01T10:00:00Z");
    await setStatus(family.id, user.id, { childId: child.id, status: "red" }, start);
    const g: string[] = [];
    const d: string[] = [];
    const un1 = subscribe(family.id, { audience: "guardian", send: (t) => g.push(t) });
    const un2 = subscribe(family.id, { audience: "display", send: (t) => d.push(t) });
    const later = new Date(start.getTime() + 6 * 60_000);
    await applyTimeouts(family.id, later);
    await applyTimeouts(family.id, new Date(later.getTime() + 60_000));
    un1();
    un2();
    expect(g.filter((t) => t === "episode.reminder")).toHaveLength(1);
    expect(d).not.toContain("episode.reminder");
    expect((await db.child.findUniqueOrThrow({ where: { id: child.id } })).currentStatus).toBe("red");
    const snap = await getGuardianSnapshot(family.id, later);
    expect(snap.children.find((c) => c.id === child.id)?.episode?.reminderDue).toBe(true);
  });
});

describe("repair tasks", () => {
  it("red with 2 tasks → done → approved → green (repaired)", async () => {
    const { user, family, child } = await makeFamily();
    await setStatus(family.id, user.id, {
      childId: child.id,
      status: "red",
      taskTemplateIds: await templates(family.id, 2),
    });
    const ep = (await openEpisode(child.id))!;
    const events: string[] = [];
    const un = subscribe(family.id, { audience: "display", send: (t) => events.push(t) });
    for (const task of ep.tasks) await markTaskDone(family.id, task.id);
    expect((await db.episodeTask.findMany({ where: { episodeId: ep.id } })).every((t) => t.state === "pending_approval")).toBe(true);
    await rejectTask(family.id, user.id, ep.tasks[0].id);
    expect((await db.episodeTask.findUniqueOrThrow({ where: { id: ep.tasks[0].id } })).state).toBe("todo");
    await markTaskDone(family.id, ep.tasks[0].id);
    await approveTask(family.id, user.id, ep.tasks[0].id);
    expect((await db.child.findUniqueOrThrow({ where: { id: child.id } })).currentStatus).toBe("red");
    const r = await approveTask(family.id, user.id, ep.tasks[1].id);
    un();
    expect(r.repaired).toBe(true);
    const closed = await db.episode.findUniqueOrThrow({ where: { id: ep.id } });
    expect(closed.endReason).toBe("repaired");
    expect((await db.child.findUniqueOrThrow({ where: { id: child.id } })).currentStatus).toBe("green");
    expect(events).toContain("episode.repaired");
    expect(events).not.toContain("task.pending");
  });

  it("display cannot mark a task of a closed episode or another family", async () => {
    const { user, family, child } = await makeFamily();
    await setStatus(family.id, user.id, {
      childId: child.id,
      status: "red",
      taskTemplateIds: await templates(family.id, 1),
    });
    const ep = (await openEpisode(child.id))!;
    const other = await makeFamily("Y");
    expect(await code(markTaskDone(other.family.id, ep.tasks[0].id))).toBe("not_found");
    await setStatus(family.id, user.id, { childId: child.id, status: "green" });
    expect(await code(markTaskDone(family.id, ep.tasks[0].id))).toBe("episode_closed");
    expect((await db.episodeTask.findUniqueOrThrow({ where: { id: ep.tasks[0].id } })).state).toBe("todo");
  });

  it("red without tasks only ends by a guardian", async () => {
    const { user, family, child } = await makeFamily();
    await setStatus(family.id, user.id, { childId: child.id, status: "red" }, new Date(Date.now() - 86_400_000));
    await applyTimeouts(family.id);
    expect((await db.child.findUniqueOrThrow({ where: { id: child.id } })).currentStatus).toBe("red");
  });
});

describe("stars", () => {
  it("persist across status changes and use a ledger", async () => {
    const { user, family, child } = await makeFamily();
    await giveStar(family.id, user.id, child.id, "Hjälpte till");
    await setStatus(family.id, user.id, { childId: child.id, status: "red" });
    await giveStar(family.id, user.id, child.id, null);
    await setStatus(family.id, user.id, { childId: child.id, status: "green" });
    const c = await db.child.findUniqueOrThrow({ where: { id: child.id } });
    expect(c.starCount).toBe(2);
    expect(await db.starEvent.count({ where: { childId: child.id } })).toBe(2);
  });

  it("cannot be given to another family's child", async () => {
    const { user, family } = await makeFamily();
    const other = await makeFamily("Y");
    expect(await code(giveStar(family.id, user.id, other.child.id, null))).toBe("not_found");
  });
});
