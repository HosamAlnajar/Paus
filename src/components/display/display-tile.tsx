"use client";

import { useTranslations } from "next-intl";
import type { DisplayChild } from "@/lib/snapshot-types";
import { StatusVisual } from "@/components/status-visuals/status-visual";
import { Avatar } from "@/components/guardian/avatar";
import { cn } from "@/lib/utils";
import { TaskCard } from "./task-card";

const bg = {
  green: "bg-green-status-soft",
  yellow: "bg-yellow-status-soft",
  red: "bg-red-status-soft",
} as const;

export function DisplayTile({
  child,
  single,
  starPulse,
  onOpenTasks,
  onTaskDone,
  busyTask,
}: {
  child: DisplayChild;
  single: boolean;
  starPulse: number;
  onOpenTasks: (id: string) => void;
  onTaskDone: (id: string) => void;
  busyTask: string | null;
}) {
  const t = useTranslations();
  const showTasksInline = single && child.status === "red" && child.tasks.length > 0;
  return (
    <section
      data-testid="display-tile"
      data-child={child.displayName}
      data-status={child.status}
      aria-label={child.displayName}
      className={cn(
        "relative flex min-h-0 flex-col items-center justify-center gap-3 overflow-hidden rounded-[2rem] p-4 transition-colors duration-300",
        bg[child.status],
        child.lowStimulation && "low-stim",
      )}
    >
      <header className="flex items-center gap-3">
        <Avatar emoji={child.avatarEmoji} color={child.avatarColor} size={single ? 72 : 56} />
        <h2 className={cn("font-extrabold", single ? "text-5xl" : "text-3xl")}>{child.displayName}</h2>
      </header>

      <div
        className={cn(
          "flex min-h-0 w-full flex-1 items-center justify-center",
          showTasksInline && "flex-row gap-8",
        )}
      >
        <StatusVisual
          key={child.status}
          theme={child.theme}
          status={child.status}
          size={null}
          label={t(`status.${child.status}`)}
          className={cn(
            "animate-fade-in aspect-square h-auto max-h-full",
            single ? (showTasksInline ? "w-[28vmin]" : "w-[48vmin]") : "w-[24vmin]",
          )}
        />
        {showTasksInline && (
          <ul className="flex max-w-2xl flex-1 flex-col gap-3" aria-label={t("display.tasksFor", { name: child.displayName })}>
            {child.tasks.map((task) => (
              <TaskCard key={task.id} task={task} onDone={onTaskDone} busy={busyTask === task.id} />
            ))}
          </ul>
        )}
      </div>

      <p className={cn("text-center font-bold", single ? "text-4xl" : "text-2xl")}>
        {t(`status.${child.status}`)}
      </p>

      {child.status === "red" && !showTasksInline && child.tasks.length > 0 && (
        <button
          type="button"
          onClick={() => onOpenTasks(child.id)}
          className="bg-card h-16 rounded-2xl px-8 text-2xl font-bold shadow active:scale-95"
        >
          <span aria-hidden>📋 </span>
          {t("display.seeTasks")}
          {child.tasks.some((x) => x.state === "todo") && (
            <span className="ml-2" aria-hidden>
              ({child.tasks.filter((x) => x.state !== "todo").length}/{child.tasks.length})
            </span>
          )}
        </button>
      )}

      <div
        className={cn("flex items-center gap-2 font-bold", single ? "text-3xl" : "text-2xl")}
        role="img"
        aria-label={t("display.stars", { count: child.starCount })}
        data-testid="star-count"
      >
        <span aria-hidden key={starPulse} className={starPulse ? "animate-pop inline-block" : ""}>
          ⭐
        </span>
        <span aria-hidden>{child.starCount}</span>
      </div>

      {starPulse > 0 && (
        <div
          key={`burst-${starPulse}`}
          aria-hidden
          className="animate-star-burst pointer-events-none absolute inset-0 flex items-center justify-center text-[30vmin]"
        >
          ⭐
        </div>
      )}
    </section>
  );
}
