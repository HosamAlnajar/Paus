"use client";

import { useEffect, useRef, useState } from "react";

export type StreamStatus = "connecting" | "open" | "reconnecting";

type Handlers = Record<string, (data: unknown) => void>;

/**
 * Subscribes to a Server-Sent Events endpoint with exponential-backoff reconnects (1 s → 30 s).
 * `onOpen` runs on every (re)connect so callers can refetch the full snapshot — events are hints.
 */
export function useEventStream(
  url: string,
  handlers: Handlers,
  opts: { onOpen?: () => void; onUnauthorized?: () => void; enabled?: boolean } = {},
): StreamStatus {
  const [status, setStatus] = useState<StreamStatus>("connecting");
  const handlersRef = useRef(handlers);
  const optsRef = useRef(opts);
  useEffect(() => {
    handlersRef.current = handlers;
    optsRef.current = opts;
  });

  const enabled = opts.enabled ?? true;

  useEffect(() => {
    if (!enabled) return;
    let es: EventSource | null = null;
    let delay = 1000;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    let opened = false;

    const connect = () => {
      if (stopped) return;
      es = new EventSource(url);
      opened = false;
      es.addEventListener("ready", () => {
        opened = true;
        delay = 1000;
        setStatus("open");
        optsRef.current.onOpen?.();
      });
      const types = new Set([...Object.keys(handlersRef.current), "auth.lost"]);
      for (const type of types) {
        es.addEventListener(type, (ev) => {
          if (type === "auth.lost") {
            optsRef.current.onUnauthorized?.();
            return;
          }
          let data: unknown = null;
          try {
            data = JSON.parse((ev as MessageEvent).data);
          } catch {
            return;
          }
          handlersRef.current[type]?.(data);
        });
      }
      es.onerror = () => {
        es?.close();
        es = null;
        setStatus("reconnecting");
        if (!opened) {
          // Could not connect at all: maybe unauthorized. Let the caller check.
          fetch(url, { method: "HEAD" })
            .then((r) => {
              if (r.status === 401) optsRef.current.onUnauthorized?.();
            })
            .catch(() => {});
        }
        timer = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 30_000);
      };
    };

    connect();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      es?.close();
    };
  }, [url, enabled]);

  return status;
}
