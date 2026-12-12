import { idSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { getDisplay } from "@/server/display-session";
import { isAppError } from "@/server/errors";
import { isSameOrigin, json } from "@/server/http";
import { markTaskDone } from "@/server/services/task-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, ctx: RouteContext<"/api/display/tasks/[id]/done">) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  const device = await getDisplay();
  if (!device) return json({ error: "unauthorized" }, 401);
  if (!rateLimit(`done:${device.id}`, 60, 60_000)) return json({ error: "rate_limited" }, 429);

  const parsed = idSchema.safeParse((await ctx.params).id);
  if (!parsed.success) return json({ error: "not_found" }, 404);
  try {
    // familyId comes from the device token, so another family's task is simply "not found".
    const r = await markTaskDone(device.familyId, parsed.data);
    return json({ ok: true, changed: r.changed });
  } catch (e) {
    if (isAppError(e)) {
      return json({ error: e.code }, e.code === "not_found" ? 404 : 409);
    }
    console.error("[display/tasks/done] unexpected error", e);
    return json({ error: "unknown" }, 500);
  }
}
