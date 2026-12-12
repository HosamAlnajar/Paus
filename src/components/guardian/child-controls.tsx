"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { GuardianChild } from "@/lib/snapshot-types";
import {
  approveTask,
  giveStar,
  rejectTask,
  reopenEpisode,
  setStatus,
} from "@/server/actions/status-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RepairPicker, type Template } from "./repair-picker";

/** Status / star / approval controls on the child detail page. */
export function ChildControls({ child, templates }: { child: GuardianChild; templates: Template[] }) {
  const t = useTranslations("dashboard");
  const te = useTranslations("episode");
  const tt = useTranslations("task");
  const tc = useTranslations("common");
  const tStar = useTranslations("star");
  const onError = useActionError();
  const [busy, startTransition] = useTransition();
  const [redOpen, setRedOpen] = useState(false);

  const change = (status: "green" | "yellow" | "red", extra?: object) => {
    const episodeId = child.episode?.id;
    const wasRed = child.status === "red";
    startTransition(async () => {
      const r = await callAction(() => setStatus({ childId: child.id, status, ...extra }), onError);
      if (r.ok && wasRed && status === "green" && episodeId) {
        toast.success(t("ended", { name: child.displayName }), {
          duration: 5000,
          action: { label: tc("undo"), onClick: () => void callAction(() => reopenEpisode(episodeId), onError) },
        });
      }
    });
  };

  const pending = child.tasks.filter((x) => x.state === "pending_approval");

  return (
    <div className="flex flex-col gap-3">
      {pending.map((task) => (
        <div key={task.id} className="bg-yellow-status-soft flex flex-wrap items-center gap-2 rounded-xl p-3">
          <span aria-hidden>{task.icon}</span>
          <span className="flex-1">{task.title}</span>
          <Button
            className="bg-green-status h-12 font-bold text-[#17301f]"
            disabled={busy}
            onClick={() => startTransition(async () => void (await callAction(() => approveTask(task.id), onError)))}
          >
            {tt("approve")}
          </Button>
          <Button
            variant="outline"
            className="h-12"
            disabled={busy}
            onClick={() => startTransition(async () => void (await callAction(() => rejectTask(task.id), onError)))}
          >
            {tt("notYet")}
          </Button>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Button
          className="bg-yellow-status-soft text-foreground h-14 border font-bold"
          disabled={busy}
          onClick={() =>
            startTransition(async () => {
              const r = await callAction(() => giveStar({ childId: child.id }), onError);
              if (r.ok) toast.success(t("starGiven", { name: child.displayName }), { duration: 2000 });
            })
          }
        >
          ⭐ {tStar("give")}
        </Button>
        {child.status === "red" ? (
          <Button
            className="bg-green-status col-span-1 h-14 font-bold text-[#17301f] sm:col-span-3"
            disabled={busy}
            onClick={() => change("green")}
          >
            {te("end")}
          </Button>
        ) : (
          <>
            <Button
              className="bg-yellow-status h-14 font-bold text-[#3a3210]"
              disabled={busy || child.status === "yellow"}
              onClick={() => change("yellow")}
            >
              {t("yellow")}
            </Button>
            {child.allowRed && (
              <Button
                className="bg-red-status h-14 font-bold text-[#2a1a17]"
                disabled={busy}
                onClick={() => setRedOpen(true)}
              >
                {t("red")}
              </Button>
            )}
            <Button
              className="bg-green-status h-14 font-bold text-[#17301f]"
              disabled={busy || child.status === "green"}
              onClick={() => change("green")}
            >
              {t("green")}
            </Button>
          </>
        )}
      </div>
      <Dialog open={redOpen} onOpenChange={setRedOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{child.displayName}</DialogTitle>
          </DialogHeader>
          <RepairPicker
            templates={templates}
            pending={busy}
            onConfirm={(v) => {
              setRedOpen(false);
              change("red", v);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
