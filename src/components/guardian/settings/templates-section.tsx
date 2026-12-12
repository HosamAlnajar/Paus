"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, Pencil, Trash2 } from "lucide-react";
import {
  createTaskTemplate,
  deleteTaskTemplate,
  reorderTaskTemplates,
  updateTaskTemplate,
} from "@/server/actions/task-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { TASK_ICONS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Section } from "./section";

type Item = { id: string; title: string; icon: string };

function TemplateEditor({
  initial,
  submitLabel,
  onSubmit,
  pending,
  idp,
}: {
  initial: { title: string; icon: string };
  submitLabel: string;
  onSubmit: (v: { title: string; icon: string }) => void;
  pending: boolean;
  idp: string;
}) {
  const t = useTranslations("templates");
  const [v, setV] = useState(initial);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(v);
      }}
    >
      <Label htmlFor={`tpl-title-${idp}`}>{t("titleLabel")}</Label>
      <Input
        id={`tpl-title-${idp}`}
        value={v.title}
        onChange={(e) => setV({ ...v, title: e.target.value })}
        required
        maxLength={60}
        className="h-12"
      />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("iconLabel")}</legend>
        <div className="flex flex-wrap gap-2">
          {TASK_ICONS.map((icon) => (
            <label
              key={icon}
              className={cn(
                "flex size-12 cursor-pointer items-center justify-center rounded-xl border-2 text-2xl has-focus-visible:ring-2 has-focus-visible:ring-ring",
                v.icon === icon ? "border-primary bg-accent" : "bg-muted border-transparent",
              )}
            >
              <input
                type="radio"
                className="sr-only"
                name={`tpl-icon-${idp}`}
                checked={v.icon === icon}
                onChange={() => setV({ ...v, icon })}
              />
              <span aria-hidden>{icon}</span>
              <span className="sr-only">{icon}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" className="h-12 self-start px-6" disabled={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}

export function TemplatesSection({ items }: { items: Item[] }) {
  const t = useTranslations("templates");
  const tc = useTranslations("common");
  const router = useRouter();
  const onError = useActionError();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);

  const run = (fn: () => Promise<{ ok: true; data: unknown } | { ok: false; error: string }>, msg?: string) =>
    startTransition(async () => {
      const r = await callAction(fn, onError);
      if (r.ok) {
        if (msg) toast.success(msg);
        setEditing(null);
        router.refresh();
      }
    });

  function move(i: number, d: number) {
    const ids = items.map((x) => x.id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    run(() => reorderTaskTemplates(ids));
  }

  return (
    <Section title={t("title")} hint={t("hint")} id="templates">
      {items.length === 0 && <p className="text-muted-foreground">{t("empty")}</p>}
      <ul className="flex flex-col gap-2">
        {items.map((item, i) => (
          <li key={item.id} className="rounded-xl border p-2">
            {editing === item.id ? (
              <TemplateEditor
                idp={item.id}
                initial={item}
                submitLabel={tc("save")}
                pending={pending}
                onSubmit={(v) => run(() => updateTaskTemplate(item.id, v), tc("saved"))}
              />
            ) : (
              <div className="flex items-center gap-1">
                <span aria-hidden className="w-10 text-center text-2xl">
                  {item.icon}
                </span>
                <span className="flex-1">{item.title}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-12"
                  disabled={pending || i === 0}
                  onClick={() => move(i, -1)}
                  aria-label={t("moveUp", { title: item.title })}
                >
                  <ChevronUp aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-12"
                  disabled={pending || i === items.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label={t("moveDown", { title: item.title })}
                >
                  <ChevronDown aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-12"
                  onClick={() => setEditing(item.id)}
                  aria-label={t("editLabel", { title: item.title })}
                >
                  <Pencil aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-12"
                  disabled={pending}
                  onClick={() => run(() => deleteTaskTemplate(item.id), t("deleted"))}
                  aria-label={t("deleteLabel", { title: item.title })}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="rounded-xl border border-dashed p-3">
        <h3 className="mb-2 font-semibold">{t("add")}</h3>
        <TemplateEditor
          key={items.length}
          idp="new"
          initial={{ title: "", icon: TASK_ICONS[0] }}
          submitLabel={t("add")}
          pending={pending}
          onSubmit={(v) => run(() => createTaskTemplate(v), t("added"))}
        />
      </div>
    </Section>
  );
}
