"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

const HOLD_MS = 3000;

/**
 * Invisible top-left corner: long-press 3 s opens a small menu (unpair). Keeps children from
 * navigating away from the kiosk by accident.
 */
export function HiddenMenu() {
  const t = useTranslations("display.menu");
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);

  const start = () => {
    cancel();
    timer.current = setTimeout(() => setOpen(true), HOLD_MS);
  };
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  async function unpair() {
    if (!window.confirm(t("unpairConfirm"))) return;
    await fetch("/api/display/unpair", { method: "POST" }).catch(() => {});
    router.replace("/display/pair");
    router.refresh();
  }

  return (
    <>
      <div
        aria-hidden
        data-testid="hidden-corner"
        className="fixed top-0 left-0 z-20 size-20 touch-none"
        onPointerDown={start}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
      />
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("title")}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-6"
        >
          <div className="bg-card flex w-full max-w-sm flex-col gap-3 rounded-3xl p-6 shadow-xl">
            <h2 className="text-xl font-bold">{t("title")}</h2>
            <button
              type="button"
              onClick={unpair}
              className="bg-destructive h-16 rounded-2xl text-lg font-bold text-white"
            >
              {t("unpair")}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="bg-muted h-16 rounded-2xl text-lg font-bold"
              autoFocus
            >
              {t("close")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
