"use server";

import { revalidatePath } from "next/cache";
import { childInputSchema, idSchema, reorderSchema } from "@/lib/validation";
import { publish } from "../events";
import * as children from "../services/child-service";
import { publishChildUpdated } from "../services/snapshot-service";
import { familyGuardianOrThrow } from "../session";
import { runAction } from "./result";

export async function createChild(input: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const child = await children.createChild(g.familyId, childInputSchema.parse(input));
    await publishChildUpdated(g.familyId, child.id);
    revalidatePath("/app", "layout");
    return { id: child.id };
  });
}

export async function updateChild(id: unknown, input: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const childId = idSchema.parse(id);
    await children.updateChild(g.familyId, childId, childInputSchema.parse(input));
    await publishChildUpdated(g.familyId, childId);
    revalidatePath("/app", "layout");
    return undefined;
  });
}

export async function deleteChild(id: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const childId = idSchema.parse(id);
    await children.deleteChild(g.familyId, childId);
    publish(g.familyId, { type: "child.removed", data: { childId } });
    revalidatePath("/app", "layout");
    return undefined;
  });
}

export async function reorderChildren(ids: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    await children.reorderChildren(g.familyId, reorderSchema.parse(ids));
    publish(g.familyId, { type: "family.updated", data: {} });
    revalidatePath("/app", "layout");
    return undefined;
  });
}
