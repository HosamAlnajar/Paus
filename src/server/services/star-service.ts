import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import { publish } from "../events";
import { publishChildUpdated } from "./snapshot-service";

/** Gives one star. Ledger row + cached count are updated in the same transaction. */
export async function giveStar(
  familyId: string,
  userId: string,
  childId: string,
  reason: string | null,
  now = new Date(),
) {
  const child = await db.$transaction(async (tx) => {
    const own = await tx.child.findFirst({ where: { id: childId, familyId }, select: { id: true } });
    if (!own) throw new AppError("not_found");
    await tx.starEvent.create({
      data: { childId, givenById: userId, amount: 1, reason, createdAt: now },
    });
    return tx.child.update({
      where: { id: childId },
      data: { starCount: { increment: 1 } },
      select: { id: true, starCount: true },
    });
  });
  publish(familyId, { type: "star.given", data: { childId, starCount: child.starCount } });
  await publishChildUpdated(familyId, childId);
  return child;
}

export async function listStars(familyId: string, childId: string, take = 50) {
  const own = await db.child.findFirst({ where: { id: childId, familyId }, select: { id: true } });
  if (!own) throw new AppError("not_found");
  const events = await db.starEvent.findMany({
    where: { childId },
    orderBy: { createdAt: "desc" },
    take,
  });
  const users = await db.user.findMany({
    where: { id: { in: [...new Set(events.map((e) => e.givenById))] } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return events.map((e) => ({
    id: e.id,
    amount: e.amount,
    reason: e.reason,
    createdAt: e.createdAt,
    givenByName: names.get(e.givenById) ?? null,
  }));
}
