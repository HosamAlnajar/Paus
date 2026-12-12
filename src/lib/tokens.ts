import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { pausSecret } from "./env";

/** Random 32-byte token, base64url (43 chars). */
export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** 6-digit numeric code from a CSPRNG. */
export function randomPairingCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/** Pairing codes are short, so they are keyed with a server secret before storage. */
export function hashPairingCode(code: string): string {
  return createHmac("sha256", pausSecret()).update(code).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
