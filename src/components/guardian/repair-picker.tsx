"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MAX_TASKS_PER_EPISODE } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type Template = { id: string; title: string; icon: string };

/** Choose 0–3 repair tasks and an optional private note, then confirm red. */
export function RepairPicker({
  templates,
  onConfirm,
  pending,
}: {
  templates: Template[];
  onConfirm: (v: { taskTemplateIds: string[]; note: string }) => void;
  pending: boolean;
}) {
  const t = useTranslations("pause");
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");

  function toggle(id: string) {
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : s.length >= MAX_TASKS_PER_EPISODE ? s : [...s, id],
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="font-semibold">{t("chooseTasks", { max: MAX_TASKS_PER_EPISODE })}</legend>
        <p className="text-muted-foreground mb-3 text-sm">{t("tasksOptional")}</p>
        <div className="flex flex-col gap-2">
          {templates.map((tpl) => {
            const on = selected.includes(tpl.id);
            const disabled = !on && selected.length >= MAX_TASKS_PER_EPISODE;
            return (
              <label
                key={tpl.id}
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  on ? "border-primary bg-accent" : "border-border",
                  disabled && "cursor-not-allowed opacity-50",
                )}
              >
                <input
                  type="checkbox"
                  className="size-5"
                  checked={on}
                  disabled={disabled}
                  onChange={() => toggle(tpl.id)}
                />
                <span aria-hidden className="text-2xl">
                  {tpl.icon}
                </span>
                <span>{tpl.title}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="flex flex-col gap-2">
        <Label htmlFor="episode-note">{t("noteLabel")}</Label>
        <Textarea
          id="episode-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("notePlaceholder")}
          maxLength={500}
        />
      </div>
      <Button
        type="button"
        size="lg"
        className="bg-red-status h-14 text-lg font-bold text-[#2a1a17] hover:opacity-90"
        disabled={pending}
        onClick={() => onConfirm({ taskTemplateIds: selected, note })}
      >
        {t("confirmRed")}
      </Button>
    </div>
  );
}
