import { getGuardian } from "@/server/session";
import { json } from "@/server/http";
import { getGuardianSnapshot } from "@/server/services/snapshot-service";
import { applyTimeouts } from "@/server/services/status-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await getGuardian();
  if (!g?.familyId) return json({ error: "unauthorized" }, 401);
  await applyTimeouts(g.familyId);
  return json(await getGuardianSnapshot(g.familyId));
}
