import "server-only";
import { subscribe, type Audience } from "./events";

const HEARTBEAT_MS = 25_000;

/**
 * Builds a Server-Sent Events response subscribed to a family's events.
 * `stillAuthorized` is re-checked on every heartbeat so revoked devices / removed guardians
 * are disconnected even if they missed an event.
 */
export function sseResponse(opts: {
  request: Request;
  familyId: string;
  audience: Audience;
  displayId?: string;
  stillAuthorized: () => Promise<boolean>;
}): Response {
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const send = (type: string, data: unknown) => {
        write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
        if (
          type === "family.deleted" ||
          (type === "display.revoked" &&
            opts.audience === "display" &&
            (data as { displayId?: string })?.displayId === opts.displayId)
        ) {
          // Give the client the event, then end the stream.
          setTimeout(() => cleanup(), 50);
        }
      };

      const unsubscribe = subscribe(opts.familyId, {
        audience: opts.audience,
        displayId: opts.displayId,
        send,
      });

      const heartbeat = setInterval(async () => {
        write(`: ping\n\n`);
        try {
          if (!(await opts.stillAuthorized())) {
            write(`event: auth.lost\ndata: {}\n\n`);
            cleanup();
          }
        } catch {
          /* transient DB error: keep the stream */
        }
      }, HEARTBEAT_MS);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      opts.request.signal.addEventListener("abort", () => cleanup());
      write(`retry: 3000\nevent: ready\ndata: {}\n\n`);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
