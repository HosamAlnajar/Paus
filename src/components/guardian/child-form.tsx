"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createChild, updateChild } from "@/server/actions/child-actions";
import { AVATAR_COLORS, AVATAR_COLOR_KEYS, AVATAR_EMOJIS, THEMES } from "@/lib/constants";
import type { ChildInput } from "@/lib/validation";
import { callAction, useActionError } from "@/lib/use-action-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { StatusVisual } from "@/components/status-visuals/status-visual";
import { cn } from "@/lib/utils";

const DEFAULTS: ChildInput = {
  displayName: "",
  avatarEmoji: "🦊",
  avatarColor: "sky",
  birthYear: null,
  theme: "faces",
  allowRed: true,
  lowStimulation: false,
};

export function ChildForm({
  childId,
  initial,
  onSaved,
  submitLabel,
}: {
  childId?: string;
  initial?: ChildInput;
  onSaved?: (id: string) => void;
  submitLabel?: string;
}) {
  const t = useTranslations("child");
  const tc = useTranslations("common");
  const tColors = useTranslations("colors");
  const onError = useActionError();
  const [v, setV] = useState<ChildInput>(initial ?? DEFAULTS);
  const [pending, startTransition] = useTransition();
  const idp = childId ?? "new";

  function set<K extends keyof ChildInput>(key: K, value: ChildInput[K]) {
    setV((prev) => ({ ...prev, [key]: value }));
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      if (childId) {
        const r = await callAction(() => updateChild(childId, v), onError);
        if (r.ok) {
          toast.success(tc("saved"));
          onSaved?.(childId);
        }
      } else {
        const r = await callAction(() => createChild(v), onError);
        if (r.ok) {
          toast.success(t("created", { name: v.displayName }));
          if (!initial) setV(DEFAULTS);
          onSaved?.(r.data.id);
        }
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`name-${idp}`}>{t("displayName")}</Label>
        <Input
          id={`name-${idp}`}
          value={v.displayName}
          onChange={(e) => set("displayName", e.target.value)}
          required
          maxLength={30}
          autoComplete="off"
          className="h-12"
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("emoji")}</legend>
        <div className="flex flex-wrap gap-2">
          {AVATAR_EMOJIS.map((emoji) => (
            <label
              key={emoji}
              className={cn(
                "flex size-12 cursor-pointer items-center justify-center rounded-xl border-2 text-2xl has-focus-visible:ring-2 has-focus-visible:ring-ring",
                v.avatarEmoji === emoji ? "border-primary bg-accent" : "border-transparent bg-muted",
              )}
            >
              <input
                type="radio"
                name={`emoji-${idp}`}
                value={emoji}
                checked={v.avatarEmoji === emoji}
                onChange={() => set("avatarEmoji", emoji)}
                className="sr-only"
              />
              <span aria-hidden>{emoji}</span>
              <span className="sr-only">{emoji}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("color")}</legend>
        <div className="flex flex-wrap gap-2">
          {AVATAR_COLOR_KEYS.map((key) => (
            <label
              key={key}
              title={tColors(key)}
              className={cn(
                "flex size-12 cursor-pointer items-center justify-center rounded-full border-4 has-focus-visible:ring-2 has-focus-visible:ring-ring",
                v.avatarColor === key ? "border-foreground" : "border-transparent",
              )}
              style={{ background: AVATAR_COLORS[key].bg }}
            >
              <input
                type="radio"
                name={`color-${idp}`}
                value={key}
                checked={v.avatarColor === key}
                onChange={() => set("avatarColor", key)}
                className="sr-only"
              />
              <span className="sr-only">{tColors(key)}</span>
              {v.avatarColor === key && <span aria-hidden>✓</span>}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`by-${idp}`}>{t("birthYear")}</Label>
        <Input
          id={`by-${idp}`}
          type="number"
          inputMode="numeric"
          min={new Date().getFullYear() - 18}
          max={new Date().getFullYear()}
          value={v.birthYear ?? ""}
          onChange={(e) => set("birthYear", e.target.value === "" ? null : Number(e.target.value))}
          aria-describedby={`by-hint-${idp}`}
          className="h-12 w-32"
        />
        <p id={`by-hint-${idp}`} className="text-muted-foreground text-sm">
          {t("birthYearHint")}
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t("theme")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {THEMES.map((theme) => (
            <label
              key={theme}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 p-2 text-sm has-focus-visible:ring-2 has-focus-visible:ring-ring",
                v.theme === theme ? "border-primary bg-accent" : "border-border",
              )}
            >
              <input
                type="radio"
                name={`theme-${idp}`}
                value={theme}
                checked={v.theme === theme}
                onChange={() => set("theme", theme)}
                className="sr-only"
              />
              <StatusVisual theme={theme} status="green" size={48} />
              {t(`themes.${theme}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex items-start justify-between gap-4">
        <div>
          <Label htmlFor={`red-${idp}`}>{t("allowRed")}</Label>
          <p className="text-muted-foreground text-sm">{t("allowRedHint")}</p>
        </div>
        <Switch
          id={`red-${idp}`}
          checked={v.allowRed}
          onCheckedChange={(c) => set("allowRed", c)}
        />
      </div>
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label htmlFor={`low-${idp}`}>{t("lowStimulation")}</Label>
          <p className="text-muted-foreground text-sm">{t("lowStimulationHint")}</p>
        </div>
        <Switch
          id={`low-${idp}`}
          checked={v.lowStimulation}
          onCheckedChange={(c) => set("lowStimulation", c)}
        />
      </div>

      <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
        {submitLabel ?? (childId ? tc("save") : t("add"))}
      </Button>
    </form>
  );
}
