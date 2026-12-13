import "server-only";
import { db } from "../db";

/**
 * Overview for the host/admin. Deliberately minimal: accounts and family-level counts only —
 * no children's names, notes, episodes or stars (privacy by default).
 */
export async function getAdminOverview(now = new Date()) {
  const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
  const [users, families, counts] = await Promise.all([
    db.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        family: { select: { name: true } },
        sessions: { orderBy: { updatedAt: "desc" }, take: 1, select: { updatedAt: true } },
      },
    }),
    db.family.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        createdAt: true,
        _count: {
          select: { guardians: true, children: true, displays: { where: { revokedAt: null } } },
        },
      },
    }),
    Promise.all([
      db.user.count({ where: { createdAt: { gte: weekAgo } } }),
      db.child.count(),
      db.displayDevice.count({ where: { revokedAt: null } }),
    ]),
  ]);

  return {
    totals: {
      users: users.length,
      newUsersLast7Days: counts[0],
      families: families.length,
      children: counts[1],
      displays: counts[2],
    },
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      isAdmin: u.role === "admin",
      createdAt: u.createdAt,
      familyName: u.family?.name ?? null,
      lastActiveAt: u.sessions[0]?.updatedAt ?? null,
    })),
    families: families.map((f) => ({
      id: f.id,
      name: f.name,
      createdAt: f.createdAt,
      guardians: f._count.guardians,
      children: f._count.children,
      displays: f._count.displays,
    })),
  };
}
