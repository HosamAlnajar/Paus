import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { createFamily } from "@/server/services/family-service";
import { createChild } from "@/server/services/child-service";
import type { ChildInput } from "@/lib/validation";

export async function makeUser(name = "Test") {
  const id = randomUUID().replace(/-/g, "");
  return db.user.create({ data: { id, name, email: `${id}@example.test` } });
}

export const childInput = (over: Partial<ChildInput> = {}): ChildInput => ({
  displayName: "Ali",
  avatarEmoji: "🦊",
  avatarColor: "sky",
  birthYear: 2019,
  theme: "faces",
  allowRed: true,
  lowStimulation: false,
  ...over,
});

/** A family with one guardian and one child. */
export async function makeFamily(name = "Familjen Test") {
  const user = await makeUser();
  const family = await createFamily(user.id, name);
  const child = await createChild(family.id, childInput());
  return { user, family, child };
}
