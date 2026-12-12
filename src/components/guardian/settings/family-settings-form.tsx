"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { updateFamilySettings } from "@/server/actions/family-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import type { FamilySettingsInput } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Section } from "./section";

export function FamilySettingsForm({ initial }: { initial: FamilySettingsInput }) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const onError = useActionError();
  const [v, setV] = useState(initial);
  const [pending, startTransition] = useTransition();

  return (
    <Section title={t("family")}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const r = await callAction(() => updateFamilySettings(v), onError);
            if (r.ok) toast.success(tc("saved"));
          });
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="family-name">{t("familyName")}</Label>
          <Input
            id="family-name"
            value={v.name}
            onChange={(e) => setV({ ...v, name: e.target.value })}
            required
            maxLength={60}
            className="h-12"
          />
        </div>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 font-semibold">{t("timers")}</legend>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="yellow-min">{t("yellowAutoClear")}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="yellow-min"
                type="number"
                min={1}
                max={120}
                value={v.yellowAutoClearMinutes}
                onChange={(e) => setV({ ...v, yellowAutoClearMinutes: Number(e.target.value) })}
                className="h-12 w-20"
              />
              <span className="text-sm">{tc("minutes")}</span>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="red-min">{t("redReminder")}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="red-min"
                type="number"
                min={1}
                max={240}
                value={v.redReminderMinutes}
                onChange={(e) => setV({ ...v, redReminderMinutes: Number(e.target.value) })}
                className="h-12 w-20"
              />
              <span className="text-sm">{tc("minutes")}</span>
            </div>
          </div>
        </fieldset>
        <Button type="submit" size="lg" className="h-12 self-start px-8 text-base" disabled={pending}>
          {tc("save")}
        </Button>
      </form>
    </Section>
  );
}
