import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import type { TaskTemplateInput } from "@/lib/validation";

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
