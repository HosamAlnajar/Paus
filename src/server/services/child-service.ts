import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import { MAX_CHILDREN } from "@/lib/constants";
import type { ChildInput } from "@/lib/validation";

/** Loads a child and verifies it belongs to the family. Throws not_found otherwise. */
export async function getChildForFamily(familyId: string, childId: string) {
  const child = await db.child.findFirst({ where: { id: childId, familyId } });
  if (!child) throw new AppError("not_found");
  return child;
}

export async function listChildren(familyId: string) {
  return db.child.findMany({
    where: { familyId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export async function createChild(familyId: string, input: ChildInput) {
  return db.$transaction(async (tx) => {
    const count = await tx.child.count({ where: { familyId } });
    if (count >= MAX_CHILDREN) throw new AppError("too_many_children");
    return tx.child.create({
      data: {
        familyId,
        displayName: input.displayName,
        avatarEmoji: input.avatarEmoji,
        avatarColor: input.avatarColor,
        birthYear: input.birthYear,
        theme: input.theme,
        allowRed: input.allowRed,
        lowStimulation: input.lowStimulation,
        sortOrder: count,
      },
    });
  });
}

export async function updateChild(familyId: string, childId: string, input: ChildInput) {
  await getChildForFamily(familyId, childId);
  return db.child.update({
    where: { id: childId },
    data: {
      displayName: input.displayName,
      avatarEmoji: input.avatarEmoji,
      avatarColor: input.avatarColor,
      birthYear: input.birthYear,
      theme: input.theme,
      allowRed: input.allowRed,
      lowStimulation: input.lowStimulation,
    },
  });
}

export async function deleteChild(familyId: string, childId: string) {
  await getChildForFamily(familyId, childId);
  await db.child.delete({ where: { id: childId } });
}

/** Reorders children; `ids` must be exactly the family's children. */
export async function reorderChildren(familyId: string, ids: string[]) {
  const children = await db.child.findMany({ where: { familyId }, select: { id: true } });
  const own = new Set(children.map((c) => c.id));
  if (ids.length !== own.size || new Set(ids).size !== ids.length || !ids.every((id) => own.has(id))) {
    throw new AppError("invalid");
  }
  await db.$transaction(
    ids.map((id, i) => db.child.update({ where: { id }, data: { sortOrder: i } })),
  );
}
