"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { createPairingCode } from "@/server/actions/display-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { Button } from "@/components/ui/button";
import { useOrigin } from "@/hooks/use-origin";

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function PairingCodePanel({ onCreated }: { onCreated?: () => void }) {
  const t = useTranslations("displays");
  const onError = useActionError();
  const [code, setCode] = useState<{ code: string; expiresAt: number } | null>(null);
  const origin = useOrigin();
  const [pending, startTransition] = useTransition();
  const now = useNow(code !== null);

  function create() {
    startTransition(async () => {
      const r = await callAction(() => createPairingCode(), onError);
      if (r.ok) {
        setCode({ code: r.data.code, expiresAt: new Date(r.data.expiresAt).getTime() });
        onCreated?.();
      }
    });
  }

  const remaining = code ? Math.max(0, code.expiresAt - now) : 0;
  const mm = Math.floor(remaining / 60000);
  const ss = Math.floor((remaining % 60000) / 1000)
    .toString()
    .padStart(2, "0");

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">{t("instructions", { url: `${origin}/display` })}</p>
      {code && remaining > 0 ? (
        <div className="bg-muted flex flex-col items-center gap-1 rounded-2xl p-4">
          <span className="sr-only">{t("codeLabel")}</span>
          <span
            data-testid="pairing-code"
            className="font-mono text-5xl font-extrabold tracking-[0.25em]"
            aria-live="polite"
          >
            {code.code}
          </span>
          <span className="text-muted-foreground text-sm">
            {t("expiresIn", { time: `${mm}:${ss}` })}
          </span>
        </div>
      ) : (
        code && <p className="text-muted-foreground text-sm">{t("expired")}</p>
      )}
      <Button
        type="button"
        size="lg"
        variant={code ? "outline" : "default"}
        className="h-12 text-base"
        onClick={create}
        disabled={pending}
      >
        {code ? t("newCode") : t("showCode")}
      </Button>
    </div>
  );
}
