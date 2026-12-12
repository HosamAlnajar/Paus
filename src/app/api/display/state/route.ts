import { getDisplay } from "@/server/display-session";
import { json } from "@/server/http";
import { getDisplaySnapshot } from "@/server/services/snapshot-service";
import { applyTimeouts } from "@/server/services/status-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const device = await getDisplay();
  if (!device) return json({ error: "unauthorized" }, 401);
  await applyTimeouts(device.familyId);
  return json(await getDisplaySnapshot(device.familyId, device.id));
}
