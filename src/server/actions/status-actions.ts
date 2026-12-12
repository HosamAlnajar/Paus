"use server";

import { revalidatePath } from "next/cache";
import { giveStarSchema, idSchema, setStatusSchema } from "@/lib/validation";
import * as status from "../services/status-service";
import * as tasks from "../services/task-service";
import * as stars from "../services/star-service";
import { familyGuardianOrThrow } from "../session";
import { runAction } from "./result";

/** The only entry point for status transitions. */
export async function setStatus(input: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const parsed = setStatusSchema.parse(input);
    const r = await status.setStatus(g.familyId, g.id, parsed);
    revalidatePath("/app", "layout");
    return r;
  });
}

/** Undo for a manual "Avsluta" (5 s undo toast). */
export async function reopenEpisode(episodeId: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    await status.reopenEpisode(g.familyId, idSchema.parse(episodeId));
    revalidatePath("/app", "layout");
    return undefined;
  });
}

export async function approveTask(taskId: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const r = await tasks.approveTask(g.familyId, g.id, idSchema.parse(taskId));
    revalidatePath("/app", "layout");
    return { repaired: r.repaired };
  });
}

export async function rejectTask(taskId: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    await tasks.rejectTask(g.familyId, g.id, idSchema.parse(taskId));
    revalidatePath("/app", "layout");
    return undefined;
  });
}

export async function giveStar(input: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const { childId, reason } = giveStarSchema.parse(input);
    const c = await stars.giveStar(g.familyId, g.id, childId, reason ?? null);
    revalidatePath("/app", "layout");
    return { starCount: c.starCount };
  });
}
