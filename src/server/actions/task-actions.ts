"use server";

import { revalidatePath } from "next/cache";
import { idSchema, reorderSchema, taskTemplateInputSchema } from "@/lib/validation";
import * as tasks from "../services/task-service";
import { familyGuardianOrThrow } from "../session";
import { runAction } from "./result";

export async function createTaskTemplate(input: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const tpl = await tasks.createTaskTemplate(g.familyId, taskTemplateInputSchema.parse(input));
    revalidatePath("/app", "layout");
    return { id: tpl.id };
  });
}

export async function updateTaskTemplate(id: unknown, input: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    await tasks.updateTaskTemplate(g.familyId, idSchema.parse(id), taskTemplateInputSchema.parse(input));
    revalidatePath("/app", "layout");
    return undefined;
  });
}

export async function deleteTaskTemplate(id: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    await tasks.deleteTaskTemplate(g.familyId, idSchema.parse(id));
    revalidatePath("/app", "layout");
    return undefined;
  });
}

export async function reorderTaskTemplates(ids: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    await tasks.reorderTaskTemplates(g.familyId, reorderSchema.parse(ids));
    revalidatePath("/app", "layout");
    return undefined;
  });
}
