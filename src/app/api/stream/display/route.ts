import { db } from "@/server/db";
import { getDisplay } from "@/server/display-session";
import { sseResponse } from "@/server/sse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const device = await getDisplay();
  if (!device) return new Response("Unauthorized", { status: 401 });
  return sseResponse({
    request,
    familyId: device.familyId,
    audience: "display",
    displayId: device.id,
    stillAuthorized: async () => {
      const d = await db.displayDevice.findUnique({ where: { id: device.id } });
      return !!d && !d.revokedAt;
    },
  });
}

/** Cheap auth probe used by the client after a failed connection. */
export async function HEAD() {
  const device = await getDisplay();
  return new Response(null, { status: device ? 204 : 401 });
}
