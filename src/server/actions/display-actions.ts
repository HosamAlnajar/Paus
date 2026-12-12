"use server";

import { revalidatePath } from "next/cache";
import { displayNameSchema, idSchema } from "@/lib/validation";
import { publish } from "../events";
import * as displays from "../services/display-service";
import { familyGuardianOrThrow } from "../session";
import { runAction } from "./result";

export async function createPairingCode() {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const { code, expiresAt } = await displays.createPairingCode(g.familyId, g.id);
    return { code, expiresAt: expiresAt.toISOString() };
  });
}

export async function revokeDisplay(id: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const displayId = idSchema.parse(id);
    await displays.revokeDisplay(g.familyId, displayId);
    publish(g.familyId, { type: "display.revoked", guardian: { displayId }, display: { displayId } });
    revalidatePath("/app/settings");
    return undefined;
  });
}

export async function renameDisplay(id: unknown, name: unknown) {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    await displays.renameDisplay(g.familyId, idSchema.parse(id), displayNameSchema.parse(name));
    revalidatePath("/app/settings");
    return undefined;
  });
}

export async function listDisplays() {
  return runAction(async () => {
    const g = await familyGuardianOrThrow();
    const list = await displays.listDisplays(g.familyId);
    return list.map((d) => ({
      id: d.id,
      name: d.name,
      createdAt: d.createdAt.toISOString(),
      lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
    }));
  });
}
