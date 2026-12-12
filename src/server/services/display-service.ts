import "server-only";
import { db } from "../db";
import { AppError } from "../errors";
import { PAIRING_CODE_TTL_MS } from "@/lib/constants";
import { hashPairingCode, randomPairingCode, randomToken, sha256 } from "@/lib/tokens";

/** Creates a single-use 6-digit pairing code (10 min). Only an HMAC of it is stored. */
export async function createPairingCode(familyId: string, userId: string, now = new Date()) {
  const expiresAt = new Date(now.getTime() + PAIRING_CODE_TTL_MS);
  // Avoid two simultaneously valid identical codes (across all families).
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = randomPairingCode();
    const codeHash = hashPairingCode(code);
    const clash = await db.pairingCode.findFirst({
      where: { codeHash, usedAt: null, expiresAt: { gt: now } },
      select: { id: true },
    });
    if (clash) continue;
    await db.pairingCode.create({ data: { familyId, codeHash, expiresAt, createdById: userId } });
    return { code, expiresAt };
  }
  throw new Error("Could not allocate a unique pairing code");
}

/** Exchanges a valid code for a long-lived device token. */
export async function pairDisplay(code: string, name: string, now = new Date()) {
  const codeHash = hashPairingCode(code);
  return db.$transaction(async (tx) => {
    const pc = await tx.pairingCode.findFirst({
      where: { codeHash, usedAt: null, expiresAt: { gt: now } },
    });
    if (!pc) throw new AppError("pairing_invalid");
    const claimed = await tx.pairingCode.updateMany({
      where: { id: pc.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) throw new AppError("pairing_invalid");
    const token = randomToken();
    const device = await tx.displayDevice.create({
      data: {
        familyId: pc.familyId,
        name: name || "Skärm",
        tokenHash: sha256(token),
        lastSeenAt: now,
      },
    });
    return { token, device };
  });
}

/** Resolves a device token to an active (non-revoked) display. */
export async function getDisplayByToken(token: string | undefined | null, now = new Date()) {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const device = await db.displayDevice.findUnique({ where: { tokenHash: sha256(token) } });
  if (!device || device.revokedAt) return null;
  // Throttle lastSeenAt writes to once a minute.
  if (!device.lastSeenAt || now.getTime() - device.lastSeenAt.getTime() > 60_000) {
    await db.displayDevice.update({ where: { id: device.id }, data: { lastSeenAt: now } });
  }
  return device;
}

export async function listDisplays(familyId: string) {
  return db.displayDevice.findMany({
    where: { familyId, revokedAt: null },
    orderBy: { createdAt: "asc" },
  });
}

async function ownDisplay(familyId: string, id: string) {
  const d = await db.displayDevice.findFirst({ where: { id, familyId, revokedAt: null } });
  if (!d) throw new AppError("not_found");
  return d;
}

export async function revokeDisplay(familyId: string, id: string, now = new Date()) {
  await ownDisplay(familyId, id);
  await db.displayDevice.update({ where: { id }, data: { revokedAt: now } });
}

export async function renameDisplay(familyId: string, id: string, name: string) {
  await ownDisplay(familyId, id);
  return db.displayDevice.update({ where: { id }, data: { name } });
}
