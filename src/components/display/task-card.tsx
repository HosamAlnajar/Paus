"use client";

import { useTranslations } from "next-intl";
import type { TaskSnapshot } from "@/lib/snapshot-types";
import { cn } from "@/lib/utils";

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "sv-SE";
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith("sv"));
  if (voice) u.voice = voice;
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function TaskCard({
  task,
  onDone,
  busy,
}: {
  task: TaskSnapshot;
  onDone: (id: string) => void;
  busy: boolean;
}) {
  const t = useTranslations("display");
  const tt = useTranslations("task");
  return (
    <li
      data-testid="task-card"
      data-state={task.state}
      className={cn(
        "bg-card flex items-center gap-4 rounded-3xl border-4 p-4 shadow-sm",
        task.state === "approved" ? "border-green-status" : "border-transparent",
      )}
    >
      <span aria-hidden className="text-6xl leading-none">
        {task.icon}
      </span>
      <span className="flex-1 text-2xl font-bold">{task.title}</span>
      <button
        type="button"
        onClick={() => speak(task.title)}
        className="bg-muted flex size-16 shrink-0 items-center justify-center rounded-2xl text-3xl"
        aria-label={`${t("readAloud")}: ${task.title}`}
      >
        <span aria-hidden>🔊</span>
      </button>
      {task.state === "todo" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onDone(task.id)}
          className="bg-green-status h-16 min-w-32 shrink-0 rounded-2xl px-6 text-2xl font-extrabold text-[#1f2a1f] shadow active:scale-95 disabled:opacity-60"
        >
          {tt("done")}
        </button>
      )}
      {task.state === "pending_approval" && (
        <span className="bg-yellow-status-soft flex h-16 shrink-0 items-center gap-2 rounded-2xl px-4 text-lg font-bold">
          <span aria-hidden>⏳</span> {t("waiting")}
        </span>
      )}
      {task.state === "approved" && (
        <span className="bg-green-status-soft flex h-16 shrink-0 items-center gap-2 rounded-2xl px-4 text-lg font-bold">
          <span aria-hidden>✅</span> {t("approved")}
        </span>
      )}
    </li>
  );
}
