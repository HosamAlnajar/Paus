import "server-only";
import { z } from "zod";
import { isAppError, type AppErrorCode } from "../errors";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: AppErrorCode | "unknown" };

/** Runs an action body, mapping expected errors to codes and logging unexpected ones server-side. */
export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (isAppError(e)) return { ok: false, error: e.code };
    if (e instanceof z.ZodError) return { ok: false, error: "invalid" };
    // Next.js uses thrown errors for redirect()/notFound(); let them propagate.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("[action] unexpected error", e);
    return { ok: false, error: "unknown" };
  }
}
