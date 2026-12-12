"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { GuardianChild, GuardianSnapshot } from "@/lib/snapshot-types";
import { useEventStream } from "./use-event-stream";

/** Live guardian snapshot: SSE events update it, every (re)connect refetches the full snapshot. */
export function useGuardianLive(initial: GuardianSnapshot) {
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initial);
  const [lastInitial, setLastInitial] = useState(initial);
  // Server re-render (router.refresh / revalidatePath) delivers a newer snapshot: adopt it.
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setSnapshot(initial);
  }

  const nameOf = useCallback(
    (id: string) => snapshot.children.find((c) => c.id === id)?.displayName ?? "",
    [snapshot.children],
  );

  const refetch = useCallback(async () => {
    try {
      const res = await fetch("/api/guardian/state", { cache: "no-store" });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (res.ok) setSnapshot((await res.json()) as GuardianSnapshot);
    } catch {
      /* reconnect will retry */
    }
  }, [router]);

  const upsert = useCallback((child: GuardianChild) => {
    setSnapshot((s) => ({
      ...s,
      children: s.children.some((c) => c.id === child.id)
        ? s.children.map((c) => (c.id === child.id ? child : c))
        : [...s.children, child],
    }));
  }, []);

  const handlers = useMemo(
    () => ({
      "child.updated": (d: unknown) => upsert((d as { child: GuardianChild }).child),
      "child.removed": (d: unknown) => {
        const id = (d as { childId: string }).childId;
        setSnapshot((s) => ({ ...s, children: s.children.filter((c) => c.id !== id) }));
      },
      "family.updated": () => void refetch(),
      "family.deleted": () => {
        router.replace("/");
        router.refresh();
      },
      "task.pending": (d: unknown) => {
        const { childName, title } = d as { childName: string; title: string };
        toast.info(t("taskPendingToast", { name: childName, title }), { duration: 8000 });
      },
      "star.given": (d: unknown) => {
        const { childId, starCount } = d as { childId: string; starCount: number };
        setSnapshot((s) => ({
          ...s,
          children: s.children.map((c) => (c.id === childId ? { ...c, starCount } : c)),
        }));
      },
      "episode.repaired": (d: unknown) => {
        toast.success(t("repairedToast", { name: nameOf((d as { childId: string }).childId) }));
      },
      "episode.reminder": (d: unknown) => {
        const { childId, minutes } = d as { childId: string; minutes: number };
        toast.warning(t("reminderToast", { name: nameOf(childId), minutes }));
      },
    }),
    [upsert, refetch, router, t, nameOf],
  );

  const status = useEventStream("/api/stream/guardian", handlers, {
    onOpen: () => void refetch(),
    onUnauthorized: () => {
      router.replace("/login");
      router.refresh();
    },
  });

  return { snapshot, setSnapshot, upsert, refetch, status };
}
