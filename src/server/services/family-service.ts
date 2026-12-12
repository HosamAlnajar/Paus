import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import { DEFAULT_TASK_TEMPLATES } from "@/lib/constants";
import type { FamilySettingsInput } from "@/lib/validation";

/** Creates a family for a guardian who has none, seeding the default task templates. */
export async function createFamily(userId: string, name: string) {
  return db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { familyId: true } });
    if (!user) throw new AppError("forbidden");
    if (user.familyId) throw new AppError("already_in_family");

    const family = await tx.family.create({
      data: {
        name,
        taskTemplates: {
          create: DEFAULT_TASK_TEMPLATES.map((t, i) => ({ ...t, sortOrder: i })),
        },
      },
    });
    await tx.user.update({ where: { id: userId }, data: { familyId: family.id } });
    return family;
  });
}

export async function getFamily(familyId: string) {
  const family = await db.family.findUnique({ where: { id: familyId } });
  if (!family) throw new AppError("not_found");
  return family;
}

export async function listGuardians(familyId: string) {
  return db.user.findMany({
    where: { familyId },
    select: { id: true, name: true, email: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function updateFamilySettings(familyId: string, input: FamilySettingsInput) {
  return db.family.update({
    where: { id: familyId },
    data: {
      name: input.name,
      yellowAutoClearMinutes: input.yellowAutoClearMinutes,
      redReminderMinutes: input.redReminderMinutes,
    },
  });
}

/**
 * Deletes the family and all its data (children, episodes, stars, displays, templates, invites)
 * and signs out every guardian. Guardian accounts remain, without a family.
 */
export async function deleteFamily(familyId: string) {
  return db.$transaction(async (tx) => {
    const guardians = await tx.user.findMany({ where: { familyId }, select: { id: true } });
    const ids = guardians.map((g) => g.id);
    await tx.session.deleteMany({ where: { userId: { in: ids } } });
    await tx.user.updateMany({ where: { id: { in: ids } }, data: { familyId: null } });
    await tx.family.delete({ where: { id: familyId } });
    return { guardianIds: ids };
  });
}
