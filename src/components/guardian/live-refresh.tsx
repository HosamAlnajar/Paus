"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef } from "react";
import { useEventStream } from "@/hooks/use-event-stream";
import { GUARDIAN_EVENTS } from "@/lib/event-types";

/** Re-renders the current server page whenever the family changes (debounced). */
export function LiveRefresh() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handlers = useMemo(() => {
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 150);
    };
    const h: Record<string, (d: unknown) => void> = {};
    for (const e of GUARDIAN_EVENTS) h[e] = refresh;
    h["family.deleted"] = () => {
      router.replace("/");
      router.refresh();
    };
    return h;
  }, [router]);
  useEventStream("/api/stream/guardian", handlers, {
    onUnauthorized: () => {
      router.replace("/login");
      router.refresh();
    },
  });
  return null;
}
