"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { GuardianChild, GuardianSnapshot } from "@/lib/snapshot-types";
import {
  approveTask,
  giveStar,
  rejectTask,
  reopenEpisode,
  setStatus,
} from "@/server/actions/status-actions";
import { callAction, useActionError } from "@/lib/use-action-error";
import { useGuardianLive } from "@/hooks/use-guardian-live";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar } from "./avatar";
import { ChildTile } from "./child-tile";
import { PauseButton } from "./pause-button";
import { RepairPicker, type Template } from "./repair-picker";

function useMinuteTick() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function Dashboard({
  initial,
  templates,
}: {
  initial: GuardianSnapshot;
  templates: Template[];
}) {
  const t = useTranslations("dashboard");
  const te = useTranslations("episode");
  const tt = useTranslations("task");
  const tStar = useTranslations("star");
  const tc = useTranslations("common");
  const tStatus = useTranslations("status");
  const onError = useActionError();
  const { snapshot } = useGuardianLive(initial);
  const [busy, startTransition] = useTransition();
  const [redFor, setRedFor] = useState<GuardianChild | null>(null);
  const [starFor, setStarFor] = useState<GuardianChild | null>(null);
  const [starReason, setStarReason] = useState("");
  const [kept, setKept] = useState<string[]>([]);
  const now = useMinuteTick();

  const children = snapshot.children;
  const pending = children.flatMap((c) =>
    c.tasks.filter((x) => x.state === "pending_approval").map((task) => ({ child: c, task })),
  );
  const reminders = children.filter(
    (c) =>
      c.episode?.status === "red" &&
      !kept.includes(c.episode.id) &&
      (c.episode.reminderDue ||
        now - new Date(c.episode.startedAt).getTime() >= snapshot.redReminderMinutes * 60_000),
  );

  function change(child: GuardianChild, status: "green" | "yellow" | "red", extra?: object) {
    const episodeId = child.episode?.id;
    const wasRed = child.status === "red";
    startTransition(async () => {
      const r = await callAction(() => setStatus({ childId: child.id, status, ...extra }), onError);
      if (r.ok && status === "green" && wasRed && episodeId) {
        toast.success(t("ended", { name: child.displayName }), {
          duration: 5000,
          action: {
            label: tc("undo"),
            onClick: () => void callAction(() => reopenEpisode(episodeId), onError),
          },
        });
      }
    });
  }

  function star(child: GuardianChild, reason?: string) {
    startTransition(async () => {
      const r = await callAction(() => giveStar({ childId: child.id, reason }), onError);
      if (r.ok) toast.success(t("starGiven", { name: child.displayName }), { duration: 2000 });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold">{snapshot.familyName}</h1>

      {reminders.map((c) => (
        <div
          key={c.id}
          role="alert"
          data-testid="red-reminder"
          className="border-red-status bg-red-status-soft flex flex-col gap-3 rounded-2xl border-2 p-4"
        >
          <p className="font-semibold">
            <span aria-hidden>⏰ </span>
            {c.displayName}: {te("reminder", { minutes: snapshot.redReminderMinutes })}
          </p>
          <div className="flex gap-2">
            <Button
              className="bg-green-status h-12 flex-1 font-bold text-[#17301f]"
              onClick={() => change(c, "green")}
              disabled={busy}
            >
              {te("end")}
            </Button>
            <Button
              variant="outline"
              className="h-12"
              onClick={() => setKept((k) => [...k, c.episode!.id])}
            >
              {t("keep")}
            </Button>
          </div>
        </div>
      ))}

      {pending.length > 0 && (
        <section
          aria-labelledby="pending-title"
          className="border-yellow-status bg-yellow-status-soft rounded-2xl border-2 p-4"
        >
          <h2 id="pending-title" className="mb-3 text-lg font-bold">
            {t("pending")}{" "}
            <span className="bg-yellow-status rounded-full px-2 text-sm">{pending.length}</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {pending.map(({ child, task }) => (
              <li
                key={task.id}
                data-testid="pending-task"
                className="bg-card flex flex-wrap items-center gap-2 rounded-xl p-2"
              >
                <Avatar emoji={child.avatarEmoji} color={child.avatarColor} size={36} />
                <span className="flex-1">
                  {t("pendingItem", { name: child.displayName, title: task.title })}{" "}
                  <span aria-hidden>{task.icon}</span>
                </span>
                <Button
                  className="bg-green-status h-12 font-bold text-[#17301f]"
                  disabled={busy}
                  onClick={() =>
                    startTransition(async () => {
                      await callAction(() => approveTask(task.id), onError);
                    })
                  }
                >
                  {tt("approve")}
                </Button>
                <Button
                  variant="outline"
                  className="h-12"
                  disabled={busy}
                  onClick={() =>
                    startTransition(async () => {
                      await callAction(() => rejectTask(task.id), onError);
                    })
                  }
                >
                  {tt("notYet")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {children.length === 0 ? (
        <p className="text-muted-foreground">
          <Link href="/app/settings#children" className="underline">
            {t("empty")}
          </Link>
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {children.map((c) => (
            <ChildTile
              key={c.id}
              child={c}
              busy={busy}
              onYellow={() => change(c, "yellow")}
              onRed={() => setRedFor(c)}
              onGreen={() => change(c, "green")}
              onStar={() => star(c)}
              onStarWithReason={() => {
                setStarReason("");
                setStarFor(c);
              }}
            />
          ))}
        </ul>
      )}

      <Dialog open={redFor !== null} onOpenChange={(o) => !o && setRedFor(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {redFor?.displayName} – {tStatus("red")}
            </DialogTitle>
          </DialogHeader>
          {redFor && (
            <RepairPicker
              templates={templates}
              pending={busy}
              onConfirm={(v) => {
                const c = redFor;
                setRedFor(null);
                change(c, "red", v);
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={starFor !== null} onOpenChange={(o) => !o && setStarFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              ⭐ {starFor?.displayName}
            </DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (starFor) star(starFor, starReason);
              setStarFor(null);
            }}
          >
            <Label htmlFor="star-reason">{tStar("reasonLabel")}</Label>
            <Input
              id="star-reason"
              value={starReason}
              onChange={(e) => setStarReason(e.target.value)}
              placeholder={tStar("reasonPlaceholder")}
              maxLength={140}
              className="h-12"
            />
            <Button type="submit" className="h-12 text-base font-bold">
              {tStar("give")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <PauseButton />
    </div>
  );
}
