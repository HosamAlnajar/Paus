import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";
import { createFamily, deleteFamily, listGuardians } from "@/server/services/family-service";
import {
  createChild,
  deleteChild,
  getChildForFamily,
  listChildren,
  reorderChildren,
  updateChild,
} from "@/server/services/child-service";
import { acceptInvite, createInvite, getInviteInfo } from "@/server/services/invite-service";
import { childInput, makeFamily, makeUser } from "./helpers";

const code = (p: Promise<unknown>) =>
  p.then(
    () => "ok",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("family", () => {
  it("creates a family with the default templates and links the guardian", async () => {
    const user = await makeUser();
    const family = await createFamily(user.id, "Familjen A");
    const templates = await db.taskTemplate.findMany({ where: { familyId: family.id } });
    expect(templates).toHaveLength(8);
    expect(templates.map((t) => t.title)).toContain("Plocka upp efter dig");
    const u = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(u.familyId).toBe(family.id);
  });

  it("refuses a second family for the same guardian", async () => {
    const { user } = await makeFamily();
    expect(await code(createFamily(user.id, "Andra"))).toBe("already_in_family");
  });

  it("deletes everything and signs out guardians", async () => {
    const { user, family, child } = await makeFamily();
    await db.session.create({
      data: { id: "s" + user.id, token: "t" + user.id, userId: user.id, expiresAt: new Date(Date.now() + 1e6) },
    });
    await deleteFamily(family.id);
    expect(await db.child.findUnique({ where: { id: child.id } })).toBeNull();
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).familyId).toBeNull();
  });
});

describe("invites", () => {
  it("lets a second guardian join; both see the same children", async () => {
    const { user, family } = await makeFamily();
    const { token } = await createInvite(family.id, user.id);
    expect((await getInviteInfo(token))?.familyName).toBe("Familjen Test");
    const partner = await makeUser("B");
    await acceptInvite(partner.id, token);
    expect((await listGuardians(family.id)).map((g) => g.id).sort()).toEqual(
      [user.id, partner.id].sort(),
    );
    // single use
    const third = await makeUser("C");
    expect(await code(acceptInvite(third.id, token))).toBe("invite_invalid");
  });

  it("rejects expired invites and guardians who already have a family", async () => {
    const { user, family } = await makeFamily();
    const old = new Date(Date.now() - 8 * 24 * 3600 * 1000);
    const expired = await createInvite(family.id, user.id, old);
    const partner = await makeUser();
    expect(await code(acceptInvite(partner.id, expired.token))).toBe("invite_invalid");
    expect(await getInviteInfo(expired.token)).toBeNull();

    const fresh = await createInvite(family.id, user.id);
    const other = await makeFamily("Familjen Y");
    expect(await code(acceptInvite(other.user.id, fresh.token))).toBe("already_in_family");
  });

  it("stores only a hash of the token", async () => {
    const { user, family } = await makeFamily();
    const { token } = await createInvite(family.id, user.id);
    expect(await db.invite.count({ where: { tokenHash: token } })).toBe(0);
  });
});

describe("children & family isolation", () => {
  it("guardian of family X cannot read or change children of family Y", async () => {
    const x = await makeFamily("X");
    const y = await makeFamily("Y");
    expect(await code(getChildForFamily(x.family.id, y.child.id))).toBe("not_found");
    expect(await code(updateChild(x.family.id, y.child.id, childInput({ displayName: "Hack" })))).toBe(
      "not_found",
    );
    expect(await code(deleteChild(x.family.id, y.child.id))).toBe("not_found");
    expect(await code(reorderChildren(x.family.id, [y.child.id]))).toBe("invalid");
    expect((await listChildren(x.family.id)).map((c) => c.id)).toEqual([x.child.id]);
    const still = await db.child.findUniqueOrThrow({ where: { id: y.child.id } });
    expect(still.displayName).toBe("Ali");
  });

  it("creates, updates, reorders and deletes children", async () => {
    const { family, child } = await makeFamily();
    const second = await createChild(family.id, childInput({ displayName: "Bea", theme: "weather" }));
    await updateChild(family.id, child.id, childInput({ displayName: "Alfons", allowRed: false }));
    await reorderChildren(family.id, [second.id, child.id]);
    const list = await listChildren(family.id);
    expect(list.map((c) => c.displayName)).toEqual(["Bea", "Alfons"]);
    expect(list[1].allowRed).toBe(false);
    await deleteChild(family.id, second.id);
    expect(await listChildren(family.id)).toHaveLength(1);
  });

  it("limits a family to six children", async () => {
    const { family } = await makeFamily();
    for (let i = 0; i < 5; i++) await createChild(family.id, childInput());
    expect(await code(createChild(family.id, childInput()))).toBe("too_many_children");
  });
});
