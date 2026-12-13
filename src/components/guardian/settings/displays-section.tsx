"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { renameDisplay, revokeDisplay } from "@/server/actions/display-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { Button } from "@/components/ui/button";
import { PairingCodePanel } from "../pairing-code-panel";
import { Section } from "./section";

type Item = { id: string; name: string; lastSeenAt: string | null };

export function DisplaysSection({ items, now }: { items: Item[]; now: string }) {
  const t = useTranslations("displays");
  const format = useFormatter();
  const router = useRouter();
  const onError = useActionError();
  const [pending, startTransition] = useTransition();

  return (
    <Section title={t("title")} id="displays">
      {items.length === 0 ? (
        <p className="text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="display-list">
          {items.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-3">
              <span aria-hidden className="text-2xl">
                📺
              </span>
              <div className="flex-1">
                <div className="font-semibold">{d.name}</div>
                <div className="text-muted-foreground text-xs">
                  {t("lastSeen", {
                    time: d.lastSeenAt ? format.relativeTime(new Date(d.lastSeenAt), new Date(now)) : t("never"),
                  })}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-12"
                disabled={pending}
                onClick={() => {
                  const name = window.prompt(t("nameLabel"), d.name);
                  if (!name) return;
                  startTransition(async () => {
                    const r = await callAction(() => renameDisplay(d.id, name), onError);
                    if (r.ok) {
                      toast.success(t("renamed"));
                      router.refresh();
                    }
                  });
                }}
              >
                {t("rename")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="h-12"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const r = await callAction(() => revokeDisplay(d.id), onError);
                    if (r.ok) {
                      toast.success(t("revoked"));
                      router.refresh();
                    }
                  })
                }
              >
                {t("revoke")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <h3 className="mt-2 font-semibold">{t("add")}</h3>
      <PairingCodePanel />
    </Section>
  );
}
