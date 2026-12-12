"use client";

import { useTranslations } from "next-intl";
import type { DisplayChild } from "@/lib/snapshot-types";
import { StatusVisual } from "@/components/status-visuals/status-visual";
import { Avatar } from "@/components/guardian/avatar";
import { cn } from "@/lib/utils";
import { TaskCard } from "./task-card";

/** Full-screen task list for one child (used when several children share the display). */
export function TaskView({
  child,
  onBack,
  onDone,
  busyTask,
}: {
  child: DisplayChild;
  onBack: () => void;
  onDone: (id: string) => void;
  busyTask: string | null;
}) {
  const t = useTranslations("display");
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("tasksFor", { name: child.displayName })}
      className={cn(
        "bg-red-status-soft animate-fade-in fixed inset-0 z-40 flex flex-col gap-4 p-6",
        child.lowStimulation && "low-stim",
      )}
    >
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onBack}
          className="bg-card h-16 rounded-2xl px-8 text-2xl font-bold shadow active:scale-95"
          autoFocus
        >
          <span aria-hidden>⬅️ </span>
          {t("back")}
        </button>
        <Avatar emoji={child.avatarEmoji} color={child.avatarColor} size={64} />
        <h2 className="text-4xl font-extrabold">{child.displayName}</h2>
        <StatusVisual theme={child.theme} status="red" size={80} className="ml-auto" />
      </div>
      <ul className="mx-auto flex w-full max-w-3xl flex-col gap-4 overflow-auto">
        {child.tasks.map((task) => (
          <TaskCard key={task.id} task={task} onDone={onDone} busy={busyTask === task.id} />
        ))}
      </ul>
    </div>
  );
}
