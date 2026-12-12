"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createInvite } from "@/server/actions/family-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Section } from "./section";

export function InviteSection({ guardians }: { guardians: { id: string; name: string }[] }) {
  const t = useTranslations("settings");
  const onError = useActionError();
  const [url, setUrl] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  async function copy() {
    if (!url) return;
    // navigator.clipboard is unavailable over plain HTTP on the LAN: fall back to selecting.
    if (window.isSecureContext && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        toast.success(t("inviteCopied"));
        return;
      } catch {
        /* fall through */
      }
    }
    inputRef.current?.focus();
    inputRef.current?.select();
    toast.info(t("inviteSelect"));
  }

  return (
    <Section title={t("guardians")}>
      <ul className="flex flex-col gap-1">
        {guardians.map((g) => (
          <li key={g.id} className="font-semibold">
            <span aria-hidden>👤 </span>
            {g.name}
          </li>
        ))}
      </ul>
      <h3 className="mt-2 font-semibold">{t("invite")}</h3>
      <p className="text-muted-foreground text-sm">{t("inviteHint")}</p>
      {url && (
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            readOnly
            value={url}
            aria-label={t("invite")}
            onFocus={(e) => e.currentTarget.select()}
            className="h-12 font-mono text-xs"
            data-testid="invite-url"
          />
          <Button type="button" className="h-12" onClick={copy}>
            {t("inviteCopy")}
          </Button>
        </div>
      )}
      <Button
        type="button"
        variant={url ? "outline" : "default"}
        size="lg"
        className="h-12 self-start text-base"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await callAction(() => createInvite(), onError);
            if (r.ok) setUrl(r.data.url);
          })
        }
      >
        {t("inviteCreate")}
      </Button>
    </Section>
  );
}
