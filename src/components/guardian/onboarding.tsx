"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { createFamily } from "@/server/actions/family-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChildForm } from "./child-form";
import { PairingCodePanel } from "./pairing-code-panel";

type Step = "family" | "child" | "display";

export function Onboarding({ initialStep }: { initialStep: Step }) {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const onError = useActionError();
  const [step, setStep] = useState<Step>(initialStep);
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();

  function submitFamily(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await callAction(() => createFamily(name), onError);
      if (r.ok) setStep("child");
    });
  }

  return (
    <>
      <h1 className="text-center text-3xl font-extrabold">{t("title")}</h1>
      <ol className="flex justify-center gap-2" aria-hidden>
        {(["family", "child", "display"] as const).map((s) => (
          <li
            key={s}
            className={`h-2 w-10 rounded-full ${s === step ? "bg-primary" : "bg-muted"}`}
          />
        ))}
      </ol>

      {step === "family" && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-xl font-bold">{t("familyStep")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitFamily} className="flex flex-col gap-4">
              <Label htmlFor="family-name">{t("familyName")}</Label>
              <Input
                id="family-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("familyNamePlaceholder")}
                required
                maxLength={60}
                className="h-12"
              />
              <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
                {t("createFamily")}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {step === "child" && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-xl font-bold">{t("childStep")}</h2>
            </CardTitle>
            <p className="text-muted-foreground text-sm">{t("childStepHint")}</p>
          </CardHeader>
          <CardContent>
            <ChildForm onSaved={() => setStep("display")} />
          </CardContent>
        </Card>
      )}

      {step === "display" && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-xl font-bold">{t("displayStep")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <PairingCodePanel />
            <p className="text-muted-foreground text-sm">{t("displayLater")}</p>
            <Button
              size="lg"
              className="h-12 text-base"
              onClick={() => {
                router.push("/app");
                router.refresh();
              }}
            >
              {t("finish")}
            </Button>
          </CardContent>
        </Card>
      )}
    </>
  );
}
