import "server-only";
import { applyTimeouts } from "./services/status-service";

const INTERVAL_MS = 30_000;

const g = globalThis as unknown as { __pausScheduler?: ReturnType<typeof setInterval> };

/** Single in-process timer loop (rules 3 & 4). Safe to call more than once. */
export function startScheduler() {
  if (g.__pausScheduler) return;
  let running = false;
  g.__pausScheduler = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await applyTimeouts();
    } catch (e) {
      console.error("[scheduler] applyTimeouts failed", e);
    } finally {
      running = false;
    }
  }, INTERVAL_MS);
  g.__pausScheduler.unref?.();
  console.info("[scheduler] started (every 30 s)");
}
