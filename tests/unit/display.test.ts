import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import {
  createPairingCode,
  getDisplayByToken,
  pairDisplay,
  renameDisplay,
  revokeDisplay,
} from "@/server/services/display-service";
import { rateLimit } from "@/lib/rate-limit";
import { makeFamily } from "./helpers";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("display pairing", () => {
  it("pairs with a valid code exactly once and stores only hashes", async () => {
    const { user, family } = await makeFamily();
    const { code: pin } = await createPairingCode(family.id, user.id);
    expect(pin).toMatch(/^\d{6}$/);
    expect(await db.pairingCode.count({ where: { codeHash: pin } })).toBe(0);

    const { token, device } = await pairDisplay(pin, "Köket");
    expect(device.familyId).toBe(family.id);
    expect(device.name).toBe("Köket");
    expect(device.tokenHash).not.toBe(token);
    expect((await getDisplayByToken(token))?.id).toBe(device.id);

    expect(await code(pairDisplay(pin, ""))).toBe("pairing_invalid");
  });

  it("rejects expired codes", async () => {
    const { user, family } = await makeFamily();
    const { code: pin } = await createPairingCode(family.id, user.id, new Date(Date.now() - 11 * 60_000));
    expect(await code(pairDisplay(pin, ""))).toBe("pairing_invalid");
  });

  it("revoked displays lose access; other families cannot revoke or rename", async () => {
    const { user, family } = await makeFamily();
    const other = await makeFamily("Y");
    const { code: pin } = await createPairingCode(family.id, user.id);
    const { token, device } = await pairDisplay(pin, "");
    expect(await code(revokeDisplay(other.family.id, device.id))).toBe("not_found");
    expect(await code(renameDisplay(other.family.id, device.id, "x"))).toBe("not_found");
    await revokeDisplay(family.id, device.id);
    expect(await getDisplayByToken(token)).toBeNull();
  });

  it("ignores malformed tokens", async () => {
    expect(await getDisplayByToken("not a token")).toBeNull();
    expect(await getDisplayByToken(undefined)).toBeNull();
  });
});

describe("rate limit", () => {
  it("allows 5 attempts per window", () => {
    const key = `test:${Math.random()}`;
    const now = 1_000_000;
    for (let i = 0; i < 5; i++) expect(rateLimit(key, 5, 600_000, now + i)).toBe(true);
    expect(rateLimit(key, 5, 600_000, now + 10)).toBe(false);
    expect(rateLimit(key, 5, 600_000, now + 600_001)).toBe(true);
  });
});
