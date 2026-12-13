import "server-only";
import { appOrigins } from "@/lib/env";

/**
 * CSRF guard for state-changing route handlers: the Origin header must be present and either
 * one of the configured APP_ORIGINS or the request's own origin.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  if (appOrigins().includes(origin)) return true;
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Client IP. With TRUSTED_IP_HEADER (e.g. "cf-connecting-ip" behind Cloudflare Tunnel, with the
 * server bound to 127.0.0.1) the header is set by the proxy and trustworthy. Otherwise this is a
 * best-effort, spoofable X-Forwarded-For value (see DECISIONS.md).
 */
export function clientIp(request: Request): string {
  const trusted = process.env.TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (trusted) {
    return request.headers.get(trusted)?.trim().slice(0, 64) || "unknown";
  }
  const xff = request.headers.get("x-forwarded-for");
  return xff?.split(",")[0]?.trim().slice(0, 64) || "unknown";
}

export function isHttps(request: Request): boolean {
  return (
    new URL(request.url).protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https"
  );
}

export function json(data: unknown, status = 200, headers?: HeadersInit): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

/** Reads a small JSON body (max 2 KB). Returns undefined on any problem. */
export async function readSmallJson(request: Request): Promise<unknown> {
  const len = Number(request.headers.get("content-length") ?? "0");
  if (len > 2048) return undefined;
  try {
    const text = await request.text();
    if (text.length > 2048) return undefined;
    return text ? JSON.parse(text) : {};
  } catch {
    return undefined;
  }
}
