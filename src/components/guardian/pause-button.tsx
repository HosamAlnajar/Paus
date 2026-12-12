"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";

/** The big, always-visible "Jag behöver en paus" button: ripple + scale + haptic. */
export function PauseButton() {
  const t = useTranslations("pause");
  const router = useRouter();
  const [ripples, setRipples] = useState<number[]>([]);
  const [pressed, setPressed] = useState(false);

  function go() {
    try {
      navigator.vibrate?.(60); // optional: unsupported on iOS
    } catch {
      /* ignore */
    }
    setRipples((r) => [...r, Date.now()]);
    setPressed(true);
    setTimeout(() => router.push("/app/pause"), 260);
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center bg-gradient-to-t from-[#faf7f0] via-[#faf7f0]/90 to-transparent px-4 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={go}
        onPointerEnter={() => router.prefetch("/app/pause")}
        className={`bg-primary text-primary-foreground pointer-events-auto relative h-20 w-full max-w-md overflow-hidden rounded-full text-2xl font-extrabold shadow-xl transition-transform duration-200 active:scale-95 ${pressed ? "scale-95" : ""}`}
      >
        {ripples.map((id) => (
          <span
            key={id}
            aria-hidden
            className="absolute inset-0 m-auto size-24 rounded-full bg-white/60"
            style={{ animation: "paus-ripple 700ms ease-out forwards" }}
          />
        ))}
        <span className="relative">
          <span aria-hidden>🌿 </span>
          {t("button")}
        </span>
      </button>
    </div>
  );
}
