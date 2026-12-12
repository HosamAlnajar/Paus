"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

const CYCLES = 3;
const IN_MS = 4000;
const OUT_MS = 6000;

/** 3 slow breaths (4 s in, 6 s out). Skippable. Respects prefers-reduced-motion. */
export function BreathingCircle({ onDone }: { onDone: () => void }) {
  const t = useTranslations("pause");
  const [step, setStep] = useState(0); // 0..CYCLES*2-1, even = in, odd = out
  const [started, setStarted] = useState(false);
  const inhale = step % 2 === 0;

  useEffect(() => {
    // Start expanded state on the next frame so the first transition animates.
    const raf = requestAnimationFrame(() => setStarted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (step >= CYCLES * 2) {
      onDone();
      return;
    }
    const id = setTimeout(() => setStep((s) => s + 1), inhale ? IN_MS : OUT_MS);
    return () => clearTimeout(id);
  }, [step, inhale, onDone]);

  const expanded = started && inhale;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 py-6">
      <h1 className="text-2xl font-bold">{t("breatheTitle")}</h1>
      <div className="relative flex size-72 items-center justify-center">
        <div
          aria-hidden
          className="bg-primary/25 absolute inset-0 rounded-full motion-reduce:transition-none"
          style={{
            transform: `scale(${expanded ? 1 : 0.55})`,
            transition: `transform ${inhale ? IN_MS : OUT_MS}ms ease-in-out`,
          }}
        />
        <div
          aria-hidden
          className="bg-primary/40 absolute inset-10 rounded-full motion-reduce:transition-none"
          style={{
            transform: `scale(${expanded ? 1 : 0.6})`,
            transition: `transform ${inhale ? IN_MS : OUT_MS}ms ease-in-out`,
          }}
        />
        <p className="relative text-3xl font-extrabold" aria-live="polite">
          {inhale ? t("breatheIn") : t("breatheOut")}
        </p>
      </div>
      <p className="text-muted-foreground">
        {t("cycle", { n: Math.min(Math.floor(step / 2) + 1, CYCLES), total: CYCLES })}
      </p>
      <Button variant="outline" size="lg" className="h-12 px-8 text-base" onClick={onDone}>
        {t("skip")}
      </Button>
    </div>
  );
}
