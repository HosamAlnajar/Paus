"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import type { GuardianChild } from "@/lib/snapshot-types";
import { setStatus } from "@/server/actions/status-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { StatusVisual } from "@/components/status-visuals/status-visual";
import { Button } from "@/components/ui/button";
import { Avatar } from "./avatar";
import { BreathingCircle } from "./breathing-circle";
import { RepairPicker, type Template } from "./repair-picker";

type Step = "breathe" | "child" | "action" | "repair" | "done" | "calm";

export function PauseFlow({
  childList,
  templates,
}: {
  childList: GuardianChild[];
  templates: Template[];
}) {
  const t = useTranslations("pause");
  const tDash = useTranslations("dashboard");
  const router = useRouter();
  const onError = useActionError();
  const [step, setStep] = useState<Step>("breathe");
  const [childId, setChildId] = useState<string | null>(
    childList.length === 1 ? childList[0].id : null,
  );
  const [pending, startTransition] = useTransition();
  const child = childList.find((c) => c.id === childId) ?? null;

  const afterBreath = useCallback(() => {
    setStep(childList.length === 1 ? "action" : "child");
  }, [childList.length]);

  function apply(status: "yellow" | "red", extra?: { taskTemplateIds: string[]; note: string }) {
    if (!child) return;
    startTransition(async () => {
      const r = await callAction(() => setStatus({ childId: child.id, status, ...extra }), onError);
      if (r.ok) setStep("done");
    });
  }

  const home = () => {
    router.push("/app");
    router.refresh();
  };

  return (
    <div className="flex min-h-[70dvh] flex-col">
      {step === "breathe" && <BreathingCircle onDone={afterBreath} />}

      {step === "child" && childList.length === 0 && (
        <p className="text-muted-foreground m-auto text-center">{tDash("empty")}</p>
      )}

      {step === "child" && childList.length > 0 && (
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold">{t("chooseChild")}</h1>
          <ul className="grid gap-3 sm:grid-cols-2">
            {childList.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    setChildId(c.id);
                    setStep("action");
                  }}
                  className="bg-card hover:bg-accent flex min-h-20 w-full items-center gap-3 rounded-2xl border-2 p-4 text-left"
                >
                  <Avatar emoji={c.avatarEmoji} color={c.avatarColor} />
                  <span className="flex-1 text-xl font-bold">{c.displayName}</span>
                  <StatusVisual theme={c.theme} status={c.status} size={44} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {step === "action" && child && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Avatar emoji={child.avatarEmoji} color={child.avatarColor} />
            <h1 className="text-2xl font-bold">
              {child.displayName} – {t("chooseAction")}
            </h1>
          </div>
          {child.status !== "red" && (
            <button
              type="button"
              disabled={pending || child.status === "yellow"}
              onClick={() => apply("yellow")}
              className="bg-yellow-status-soft border-yellow-status flex min-h-20 items-center gap-4 rounded-2xl border-2 p-4 text-left disabled:opacity-50"
            >
              <StatusVisual theme={child.theme} status="yellow" size={56} />
              <span>
                <span className="block text-xl font-bold">{t("yellow")}</span>
                <span className="text-sm">{t("yellowHint")}</span>
              </span>
            </button>
          )}
          {child.allowRed ? (
            child.status !== "red" && (
              <button
                type="button"
                disabled={pending}
                onClick={() => setStep("repair")}
                className="bg-red-status-soft border-red-status flex min-h-20 items-center gap-4 rounded-2xl border-2 p-4 text-left"
              >
                <StatusVisual theme={child.theme} status="red" size={56} />
                <span>
                  <span className="block text-xl font-bold">{t("red")}</span>
                  <span className="text-sm">{t("redHint")}</span>
                </span>
              </button>
            )
          ) : (
            <p className="text-muted-foreground text-sm">{t("redNotAllowed", { name: child.displayName })}</p>
          )}
          <button
            type="button"
            onClick={() => setStep("calm")}
            className="bg-green-status-soft border-green-status flex min-h-20 items-center gap-4 rounded-2xl border-2 p-4 text-left"
          >
            <StatusVisual theme={child.theme} status="green" size={56} />
            <span>
              <span className="block text-xl font-bold">{t("calm")}</span>
              <span className="text-sm">{t("calmHint")}</span>
            </span>
          </button>
        </div>
      )}

      {step === "repair" && child && (
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold">
            {child.displayName} – {t("red")}
          </h1>
          <RepairPicker
            templates={templates}
            pending={pending}
            onConfirm={(v) => apply("red", v)}
          />
        </div>
      )}

      {(step === "done" || step === "calm") && (
        <div className="animate-fade-in flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <span aria-hidden className="text-7xl">
            {step === "calm" ? "💚" : "✅"}
          </span>
          <p role="status" className="text-2xl font-bold">
            {step === "calm" ? t("calmPraise") : t("updated")}
          </p>
          <Button size="lg" className="h-14 px-10 text-lg" onClick={home}>
            {t("backHome")}
          </Button>
        </div>
      )}
    </div>
  );
}
