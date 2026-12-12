"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Maximize, Minimize } from "lucide-react";
import type { DisplayChild, DisplaySnapshot } from "@/lib/snapshot-types";
import { useEventStream, type StreamStatus } from "@/hooks/use-event-stream";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { cn } from "@/lib/utils";
import { DisplayTile } from "./display-tile";
import { TaskView } from "./task-view";
import { Celebration } from "./celebration";
import { HiddenMenu } from "./hidden-menu";

const gridFor = (n: number) =>
  n <= 1
    ? "grid-cols-1 grid-rows-1"
    : n === 2
      ? "grid-cols-1 grid-rows-2 landscape:grid-cols-2 landscape:grid-rows-1"
      : n <= 4
        ? "grid-cols-2 grid-rows-2"
        : "grid-cols-2 grid-rows-3 landscape:grid-cols-3 landscape:grid-rows-2";

function useFullscreen() {
  const [isFs, setIsFs] = useState(false);
  useEffect(() => {
    const on = () =>
      setIsFs(
        !!(document.fullscreenElement ||
          (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement),
      );
    document.addEventListener("fullscreenchange", on);
    document.addEventListener("webkitfullscreenchange", on);
    return () => {
      document.removeEventListener("fullscreenchange", on);
      document.removeEventListener("webkitfullscreenchange", on);
    };
  }, []);
  const toggle = useCallback(() => {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => void;
    };
    const doc = document as Document & { webkitExitFullscreen?: () => void };
    if (isFs) {
      if (document.exitFullscreen) void document.exitFullscreen().catch(() => {});
      else doc.webkitExitFullscreen?.();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => {});
    } else {
      el.webkitRequestFullscreen?.();
    }
  }, [isFs]);
  return { isFs, toggle };
}

function ConnectionDot({ status }: { status: StreamStatus }) {
  const t = useTranslations("display.connection");
  return (
    <div
      className="fixed bottom-2 left-2 z-20 flex items-center gap-2 rounded-full bg-white/70 px-2 py-1 text-xs"
      role="status"
      data-testid="connection"
      data-state={status}
    >
      <span
        aria-hidden
        className={cn(
          "size-2.5 rounded-full",
          status === "open" ? "bg-green-status" : "bg-yellow-status animate-pulse",
        )}
      />
      <span className={status === "open" ? "sr-only" : ""}>{t(status)}</span>
    </div>
  );
}

const HINT_KEY = "paus-wake-hint-shown";

export function DisplayApp({ initial }: { initial: DisplaySnapshot }) {
  const t = useTranslations("display");
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initial);
  const [taskChildId, setTaskChildId] = useState<string | null>(null);
  const [busyTask, setBusyTask] = useState<string | null>(null);
  const [starPulses, setStarPulses] = useState<Record<string, number>>({});
  const [celebrate, setCelebrate] = useState<{ childId: string; n: number } | null>(null);
  const [hintDismissed, setHintDismissed] = useState(() => {
    try {
      return typeof window !== "undefined" && window.localStorage.getItem(HINT_KEY) === "1";
    } catch {
      return false;
    }
  });
  const { needsHint } = useWakeLock();
  const { isFs, toggle } = useFullscreen();
  const displayIdRef = useRef(initial.displayId);

  const goPair = useCallback(() => {
    router.replace("/display/pair");
    router.refresh();
  }, [router]);

  const refetch = useCallback(async () => {
    try {
      const res = await fetch("/api/display/state", { cache: "no-store" });
      if (res.status === 401) return goPair();
      if (res.ok) setSnapshot((await res.json()) as DisplaySnapshot);
    } catch {
      /* offline: the stream reconnect will retry */
    }
  }, [goPair]);

  const upsertChild = useCallback((child: DisplayChild) => {
    setSnapshot((s) => {
      const exists = s.children.some((c) => c.id === child.id);
      return {
        ...s,
        children: exists
          ? s.children.map((c) => (c.id === child.id ? child : c))
          : [...s.children, child],
      };
    });
  }, []);

  const handlers = useMemo(
    () => ({
      "child.updated": (d: unknown) => upsertChild((d as { child: DisplayChild }).child),
      "child.removed": (d: unknown) => {
        const id = (d as { childId: string }).childId;
        setSnapshot((s) => ({ ...s, children: s.children.filter((c) => c.id !== id) }));
      },
      "family.updated": () => void refetch(),
      "star.given": (d: unknown) => {
        const { childId, starCount } = d as { childId: string; starCount: number };
        setSnapshot((s) => ({
          ...s,
          children: s.children.map((c) => (c.id === childId ? { ...c, starCount } : c)),
        }));
        setStarPulses((p) => ({ ...p, [childId]: (p[childId] ?? 0) + 1 }));
      },
      "episode.repaired": (d: unknown) => {
        const { childId } = d as { childId: string };
        setTaskChildId((cur) => (cur === childId ? null : cur));
        setCelebrate((c) => ({ childId, n: (c?.n ?? 0) + 1 }));
      },
      "display.revoked": (d: unknown) => {
        if ((d as { displayId: string }).displayId === displayIdRef.current) goPair();
      },
      "family.deleted": () => goPair(),
    }),
    [upsertChild, refetch, goPair],
  );

  const status = useEventStream("/api/stream/display", handlers, {
    onOpen: () => void refetch(),
    onUnauthorized: goPair,
  });

  // Lazy timeout check while idle (yellow auto-clear also runs server-side every 30 s).
  useEffect(() => {
    const id = setInterval(() => void refetch(), 60_000);
    return () => clearInterval(id);
  }, [refetch]);

  async function markDone(taskId: string) {
    setBusyTask(taskId);
    try {
      const res = await fetch(`/api/display/tasks/${encodeURIComponent(taskId)}/done`, {
        method: "POST",
      });
      if (res.status === 401) goPair();
      else await refetch();
    } finally {
      setBusyTask(null);
    }
  }

  const children = snapshot.children;
  const single = children.length === 1;
  const taskChild = children.find((c) => c.id === taskChildId && c.status === "red") ?? null;
  const celebrateChild = celebrate ? children.find((c) => c.id === celebrate.childId) : null;

  return (
    <main className="relative flex h-dvh flex-col bg-[#faf7f0] p-3">
      <HiddenMenu />
      <button
        type="button"
        onClick={toggle}
        className="fixed top-2 right-2 z-20 flex size-16 items-center justify-center rounded-2xl bg-white/60 text-[#3b3a4a] opacity-60 hover:opacity-100"
        aria-label={isFs ? t("exitFullscreen") : t("fullscreen")}
      >
        {isFs ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
      </button>

      {children.length === 0 ? (
        <p className="m-auto max-w-md text-center text-2xl font-bold">{t("empty")}</p>
      ) : (
        <div className={cn("grid min-h-0 flex-1 gap-3", gridFor(children.length))}>
          {children.map((c) => (
            <DisplayTile
              key={c.id}
              child={c}
              single={single}
              starPulse={starPulses[c.id] ?? 0}
              onOpenTasks={setTaskChildId}
              onTaskDone={markDone}
              busyTask={busyTask}
            />
          ))}
        </div>
      )}

      {taskChild && (
        <TaskView
          child={taskChild}
          onBack={() => setTaskChildId(null)}
          onDone={markDone}
          busyTask={busyTask}
        />
      )}

      {celebrate && celebrateChild && (
        <Celebration
          key={celebrate.n}
          name={celebrateChild.displayName}
          calm={celebrateChild.lowStimulation}
          onDone={() => setCelebrate(null)}
        />
      )}

      {needsHint && !hintDismissed && (
        <div className="fixed inset-x-0 bottom-12 z-30 mx-auto flex w-fit max-w-[90vw] items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-lg">
          <span aria-hidden>💡</span>
          <span>{t("wakeHint")}</span>
          <button
            type="button"
            className="bg-muted h-12 rounded-xl px-4 font-bold"
            onClick={() => {
              try {
                window.localStorage.setItem(HINT_KEY, "1");
              } catch {
                /* ignore */
              }
              setHintDismissed(true);
            }}
          >
            OK
          </button>
        </div>
      )}

      <ConnectionDot status={status} />
    </main>
  );
}
