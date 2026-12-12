import { db } from "@/server/db";
import { getGuardian } from "@/server/session";
import { sseResponse } from "@/server/sse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const g = await getGuardian();
  if (!g?.familyId) return new Response("Unauthorized", { status: 401 });
  const familyId = g.familyId;
  return sseResponse({
    request,
    familyId,
    audience: "guardian",
    stillAuthorized: async () => {
      const [user, sessions] = await Promise.all([
        db.user.findUnique({ where: { id: g.id }, select: { familyId: true } }),
        db.session.count({ where: { userId: g.id, expiresAt: { gt: new Date() } } }),
      ]);
      return user?.familyId === familyId && sessions > 0;
    },
  });
}

/** Cheap auth probe used by the client after a failed connection. */
export async function HEAD() {
  const g = await getGuardian();
  return new Response(null, { status: g?.familyId ? 204 : 401 });
}
