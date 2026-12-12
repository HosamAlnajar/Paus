"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { acceptInvite } from "@/server/actions/family-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { Button } from "@/components/ui/button";

export function AcceptInviteButton({ token }: { token: string }) {
  const t = useTranslations("invite");
  const router = useRouter();
  const onError = useActionError();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="lg"
      className="h-12 text-base"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await callAction(() => acceptInvite(token), onError);
          if (r.ok) {
            toast.success(t("accepted"));
            router.replace("/app");
            router.refresh();
          }
        })
      }
    >
      {t("accept")}
    </Button>
  );
}
