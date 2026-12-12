import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import { INVITE_TTL_MS } from "@/lib/constants";
import { randomToken, sha256 } from "@/lib/tokens";

/** Creates an invite and returns the raw token (only its hash is stored). */
export async function createInvite(familyId: string, userId: string, now = new Date()) {
  const token = randomToken();
  await db.invite.create({
    data: {
      familyId,
      createdById: userId,
      tokenHash: sha256(token),
      expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
    },
  });
  return { token, expiresAt: new Date(now.getTime() + INVITE_TTL_MS) };
}

/** Returns public info about a still-valid invite, or null. */
export async function getInviteInfo(token: string, now = new Date()) {
  const invite = await db.invite.findUnique({
    where: { tokenHash: sha256(token) },
    include: { family: { select: { name: true } } },
  });
  if (!invite || invite.acceptedAt || invite.expiresAt <= now) return null;
  return { familyName: invite.family.name, expiresAt: invite.expiresAt };
}

/** Accepts an invite: single use, not expired, and only for a guardian without a family. */
export async function acceptInvite(userId: string, token: string, now = new Date()) {
  return db.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { familyId: true } });
    if (!user) throw new AppError("forbidden");
    if (user.familyId) throw new AppError("already_in_family");

    const invite = await tx.invite.findUnique({ where: { tokenHash: sha256(token) } });
    if (!invite || invite.acceptedAt || invite.expiresAt <= now) {
      throw new AppError("invite_invalid");
    }
    // Conditional update guards against a concurrent double-accept.
    const claimed = await tx.invite.updateMany({
      where: { id: invite.id, acceptedAt: null },
      data: { acceptedAt: now },
    });
    if (claimed.count !== 1) throw new AppError("invite_invalid");
    await tx.user.update({ where: { id: userId }, data: { familyId: invite.familyId } });
    return { familyId: invite.familyId };
  });
}
