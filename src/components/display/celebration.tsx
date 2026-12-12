"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Celebration after all repair tasks are approved. Confetti unless low-stimulation/reduced motion. */
export function Celebration({
  name,
  calm,
  onDone,
}: {
  name: string;
  calm: boolean;
  onDone: () => void;
}) {
  const t = useTranslations("display");

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!calm && !reduced) {
      void import("canvas-confetti").then(({ default: confetti }) => {
        void confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 }, disableForReducedMotion: true });
        setTimeout(
          () => void confetti({ particleCount: 80, spread: 120, origin: { y: 0.5 } }),
          400,
        );
      });
    }
    const id = setTimeout(onDone, 5000);
    return () => clearTimeout(id);
  }, [calm, onDone]);

  return (
    <div
      role="status"
      data-testid="celebration"
      className={cn(
        "animate-fade-in pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-white/40",
        calm && "low-stim",
      )}
    >
      <div className="bg-green-status-soft flex flex-col items-center gap-3 rounded-[2rem] px-12 py-8 shadow-xl">
        <span aria-hidden className={cn("text-8xl", !calm && "animate-pop")}>
          🌈
        </span>
        <p className="text-4xl font-extrabold">{name}</p>
        <p className="text-2xl font-bold">{t("celebration")}</p>
      </div>
    </div>
  );
}
