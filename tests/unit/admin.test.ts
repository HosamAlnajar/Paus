import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { getAdminOverview } from "@/server/services/admin-service";
import { setStatus } from "@/server/services/status-service";
import { makeFamily, makeUser } from "./helpers";

describe("admin overview", () => {
  it("lists accounts and family counts but no child data", async () => {
    const { user, family, child } = await makeFamily("Familjen Admin");
    await db.child.update({ where: { id: child.id }, data: { displayName: "BARNNAMN-X" } });
    await setStatus(family.id, user.id, { childId: child.id, status: "red", note: "HEMLIG-NOT" });
    const loner = await makeUser("Utan familj");

    const o = await getAdminOverview();
    const json = JSON.stringify(o);
    expect(json).not.toContain("BARNNAMN-X");
    expect(json).not.toContain("HEMLIG-NOT");

    const u = o.users.find((x) => x.id === user.id)!;
    expect(u.familyName).toBe("Familjen Admin");
    expect(o.users.find((x) => x.id === loner.id)?.familyName).toBeNull();
    const f = o.families.find((x) => x.id === family.id)!;
    expect([f.guardians, f.children]).toEqual([1, 1]);
    expect(o.totals.users).toBeGreaterThanOrEqual(2);
  });
});
