"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { deleteFamily } from "@/server/actions/family-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Section } from "./section";

export function DeleteFamilySection({ familyName }: { familyName: string }) {
  const t = useTranslations("settings");
  const router = useRouter();
  const onError = useActionError();
  const [confirm, setConfirm] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <Section title={t("dangerZone")} hint={t("deleteFamilyHint")}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const r = await callAction(() => deleteFamily(confirm), onError);
            if (r.ok) {
              toast.success(t("deleted"));
              router.replace("/");
              router.refresh();
            }
          });
        }}
      >
        <Label htmlFor="delete-confirm">{t("deleteFamilyConfirm", { name: familyName })}</Label>
        <Input
          id="delete-confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="off"
          className="h-12"
        />
        <Button
          type="submit"
          variant="destructive"
          size="lg"
          className="h-12 self-start text-base"
          disabled={pending || confirm.trim() !== familyName}
        >
          {t("deleteFamily")}
        </Button>
      </form>
    </Section>
  );
}
