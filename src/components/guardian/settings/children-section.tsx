"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronDown, ChevronUp } from "lucide-react";
import { deleteChild, reorderChildren } from "@/server/actions/child-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { MAX_CHILDREN } from "@/lib/constants";
import type { ChildInput } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Avatar } from "../avatar";
import { ChildForm } from "../child-form";
import { Section } from "./section";

type Item = { id: string; input: ChildInput };

export function ChildrenSection({ items }: { items: Item[] }) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const tChild = useTranslations("child");
  const router = useRouter();
  const onError = useActionError();
  const [pending, startTransition] = useTransition();
  const [adding, setAdding] = useState(false);

  function move(index: number, delta: number) {
    const ids = items.map((i) => i.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    startTransition(async () => {
      const r = await callAction(() => reorderChildren(ids), onError);
      if (r.ok) router.refresh();
    });
  }

  function remove(item: Item) {
    if (!window.confirm(tChild("deleteConfirm", { name: item.input.displayName }))) return;
    startTransition(async () => {
      const r = await callAction(() => deleteChild(item.id), onError);
      if (r.ok) {
        toast.success(tChild("deleted"));
        router.refresh();
      }
    });
  }

  return (
    <Section title={t("children")} id="children">
      {items.length === 0 && <p className="text-muted-foreground">{t("childrenEmpty")}</p>}
      <ul className="flex flex-col gap-3">
        {items.map((item, i) => (
          <li key={item.id} className="rounded-xl border">
            <details>
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 p-3">
                <Avatar emoji={item.input.avatarEmoji} color={item.input.avatarColor} size={40} />
                <span className="flex-1 font-semibold">{item.input.displayName}</span>
                <span className="text-muted-foreground text-sm">{tc("edit")}</span>
              </summary>
              <div className="flex flex-col gap-4 border-t p-4">
                <ChildForm childId={item.id} initial={item.input} onSaved={() => router.refresh()} />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-12"
                    disabled={pending || i === 0}
                    onClick={() => move(i, -1)}
                    aria-label={t("moveUp", { name: item.input.displayName })}
                  >
                    <ChevronUp aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-12"
                    disabled={pending || i === items.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label={t("moveDown", { name: item.input.displayName })}
                  >
                    <ChevronDown aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="ml-auto h-12"
                    disabled={pending}
                    onClick={() => remove(item)}
                  >
                    {tc("delete")}
                  </Button>
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
      {items.length < MAX_CHILDREN &&
        (adding ? (
          <div className="rounded-xl border p-4">
            <ChildForm
              onSaved={() => {
                setAdding(false);
                router.refresh();
              }}
            />
          </div>
        ) : (
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="h-12 self-start text-base"
            onClick={() => setAdding(true)}
          >
            + {tChild("add")}
          </Button>
        ))}
    </Section>
  );
}
