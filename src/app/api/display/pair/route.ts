import { cookies } from "next/headers";
import { DISPLAY_COOKIE } from "@/lib/constants";
import { rateLimit } from "@/lib/rate-limit";
import { pairRequestSchema } from "@/lib/validation";
import { isAppError } from "@/server/errors";
import { clientIp, isHttps, isSameOrigin, json, readSmallJson } from "@/server/http";
import { pairDisplay } from "@/server/services/display-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEN_MIN = 10 * 60_000;
// Defaults per spec; only raised for the E2E suite (playwright.config.ts).
const PER_IP = Math.max(1, Number(process.env.PAIRING_LIMIT_PER_IP) || 5);
const GLOBAL = Math.max(PER_IP, Number(process.env.PAIRING_LIMIT_GLOBAL) || 30);

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);

  // 5 attempts / 10 min / IP (spec) plus a global cap, because the IP can be spoofed on the LAN.
  if (
    !rateLimit(`pair:${clientIp(request)}`, PER_IP, TEN_MIN) ||
    !rateLimit("pair:global", GLOBAL, TEN_MIN)
  ) {
    return json({ error: "rate_limited" }, 429);
  }

  const parsed = pairRequestSchema.safeParse(await readSmallJson(request));
  if (!parsed.success) return json({ error: "pairing_invalid" }, 400);

  try {
    const { token, device } = await pairDisplay(parsed.data.code, parsed.data.name);
    const jar = await cookies();
    jar.set(DISPLAY_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps(request),
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return json({ ok: true, displayId: device.id });
  } catch (e) {
    if (isAppError(e)) return json({ error: e.code }, 400);
    console.error("[display/pair] unexpected error", e);
    return json({ error: "unknown" }, 500);
  }
}
