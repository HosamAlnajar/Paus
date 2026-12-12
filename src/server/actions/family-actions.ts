"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { appOrigins } from "@/lib/env";
import { familyNameSchema, familySettingsSchema, tokenSchema } from "@/lib/validation";
import { AppError } from "../errors";
import { publish } from "../events";
import * as families from "../services/family-service";
import * as invites from "../services/invite-service";
import { familyGuardianOrThrow, guardianOrThrow } from "../session";
import { runAction } from "./result";

export async function createFamily(name: unknown) {
  return runAction(async () => {
    const g = await guardianOrThrow();
    const family = await families.createFamily(g.id, familyNameSchema.parse(name));
    revalidatePath("/app", "layout");
    return { familyId: family.id };
  });
}

export async function updateFamilySettings(input: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    await families.updateFamilySettings(g.familyId, familySettingsSchema.parse(input));
    publish(g.familyId, { type: "family.updated", data: {} });
    revalidatePath("/app", "layout");
    return undefined;
  });
}

/** Builds an absolute invite URL from the request host, but only for allowed origins. */
async function originForLinks(): Promise<string> {
  const h = await headers();
  const host = h.get("host");
  const proto = h.get("x-forwarded-proto") === "https" ? "https" : "http";
  const allowed = appOrigins();
  const candidate = host ? `${proto}://${host}` : null;
  if (candidate && allowed.includes(candidate)) return candidate;
  return allowed[0] ?? "http://localhost:3000";
}

export async function createInvite() {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const { token, expiresAt } = await invites.createInvite(g.familyId, g.id);
    const origin = await originForLinks();
    return { url: `${origin}/invite/${token}`, expiresAt: expiresAt.toISOString() };
  });
}

export async function acceptInvite(token: unknown) {
  return runAction(async () => {
    const g = await guardianOrThrow();
    const { familyId } = await invites.acceptInvite(g.id, tokenSchema.parse(token));
    publish(familyId, { type: "family.updated", data: {} });
    revalidatePath("/app", "layout");
    return undefined;
  });
}

export async function deleteFamily(confirmName: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const family = await families.getFamily(g.familyId);
    if (typeof confirmName !== "string" || confirmName.trim() !== family.name) {
      throw new AppError("invalid");
    }
    await families.deleteFamily(g.familyId);
    publish(g.familyId, { type: "family.deleted", data: {} });
    revalidatePath("/", "layout");
    return undefined;
  });
}
