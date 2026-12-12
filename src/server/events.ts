import "server-only";

export type Audience = "guardian" | "display";

/**
 * An event published to a family. Each audience gets its own payload; an audience whose payload
 * is undefined does not receive the event (e.g. `task.pending` is guardians-only, and display
 * payloads are sanitized snapshots without private notes).
 */
export type BusEvent = {
  type: string;
  guardian?: unknown;
  display?: unknown;
};

export type Subscriber = {
  audience: Audience;
  /** For displays: the device id, so `display.revoked` can target it. */
  displayId?: string;
  send: (type: string, data: unknown) => void;
};

type Bus = Map<string, Set<Subscriber>>;

// Stored on globalThis so it survives dev hot reloads (single Node process).
const g = globalThis as unknown as { __pausBus?: Bus };
const bus: Bus = g.__pausBus ?? new Map();
g.__pausBus = bus;

export function subscribe(familyId: string, sub: Subscriber): () => void {
  let set = bus.get(familyId);
  if (!set) {
    set = new Set();
    bus.set(familyId, set);
  }
  set.add(sub);
  return () => {
    set.delete(sub);
    if (set.size === 0) bus.delete(familyId);
  };
}

/** Publish after a successful DB transaction. Events are hints; snapshots are the truth. */
export function publish(familyId: string, event: { type: string; data: unknown } | BusEvent) {
  const set = bus.get(familyId);
  if (!set) return;
  const normalized: BusEvent =
    "data" in event ? { type: event.type, guardian: event.data, display: event.data } : event;
  for (const sub of [...set]) {
    const payload = sub.audience === "guardian" ? normalized.guardian : normalized.display;
    if (payload === undefined) continue;
    try {
      sub.send(normalized.type, payload);
    } catch {
      set.delete(sub);
    }
  }
}

export function subscriberCount(familyId: string): number {
  return bus.get(familyId)?.size ?? 0;
}
