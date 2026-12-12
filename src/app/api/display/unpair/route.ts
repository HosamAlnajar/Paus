import { cookies } from "next/headers";
import { DISPLAY_COOKIE } from "@/lib/constants";
import { getDisplay } from "@/server/display-session";
import { publish } from "@/server/events";
import { isSameOrigin, json } from "@/server/http";
import { revokeDisplay } from "@/server/services/display-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  const jar = await cookies();
  const device = await getDisplay();
  if (device) {
    await revokeDisplay(device.familyId, device.id);
    publish(device.familyId, {
      type: "display.revoked",
      guardian: { displayId: device.id },
      display: { displayId: device.id },
    });
  }
  jar.delete(DISPLAY_COOKIE);
  return json({ ok: true });
}
