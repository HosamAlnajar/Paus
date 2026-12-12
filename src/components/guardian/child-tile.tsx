"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { GuardianChild } from "@/lib/snapshot-types";
import { StatusVisual } from "@/components/status-visuals/status-visual";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";

const tileBg = {
  green: "border-green-status",
  yellow: "border-yellow-status bg-yellow-status-soft",
  red: "border-red-status bg-red-status-soft",
} as const;

export function ChildTile({
  child,
  busy,
  onYellow,
  onRed,
  onGreen,
  onStar,
  onStarWithReason,
}: {
  child: GuardianChild;
  busy: boolean;
  onYellow: () => void;
  onRed: () => void;
  onGreen: () => void;
  onStar: () => void;
  onStarWithReason: () => void;
}) {
  const t = useTranslations("dashboard");
  const ts = useTranslations("status");
  const te = useTranslations("episode");
  const [pop, setPop] = useState(0);
  const name = child.displayName;
  const done = child.tasks.filter((x) => x.state === "approved").length;

  return (
    <li
      data-testid="child-tile"
      data-child={name}
      data-status={child.status}
      className={cn(
        "bg-card flex flex-col gap-3 rounded-3xl border-2 p-4 transition-colors",
        tileBg[child.status],
        child.lowStimulation && "low-stim",
      )}
    >
      <div className="flex items-center gap-3">
        <Avatar emoji={child.avatarEmoji} color={child.avatarColor} />
        <div className="min-w-0 flex-1">
          <Link
            href={`/app/children/${child.id}`}
            className="block truncate text-xl font-extrabold underline-offset-4 hover:underline"
            aria-label={t("details", { name })}
          >
            {name}
          </Link>
          <div className="text-sm font-semibold">{ts(child.status)}</div>
        </div>
        <StatusVisual theme={child.theme} status={child.status} size={56} label={ts(child.status)} />
      </div>

      {child.status === "red" && child.tasks.length > 0 && (
        <p className="text-sm">
          {t("tasksProgress", { done, total: child.tasks.length })}{" "}
          <span aria-hidden>{child.tasks.map((x) => x.icon).join(" ")}</span>
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button
          type="button"
          onClick={() => {
            setPop((p) => p + 1);
            onStar();
          }}
          className="bg-yellow-status-soft hover:bg-yellow-status text-foreground h-14 flex-1 border text-lg font-bold"
          aria-label={t("giveStar", { name })}
          data-testid="give-star"
        >
          <span aria-hidden key={pop} className={pop ? "animate-pop inline-block" : ""}>
            ⭐
          </span>
          <span data-testid="tile-star-count">{child.starCount}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-14 px-4"
          onClick={onStarWithReason}
          aria-label={`${t("starWithReason")}: ${name}`}
        >
          ⭐＋
        </Button>
      </div>

      {child.status === "red" ? (
        <Button
          type="button"
          disabled={busy}
          onClick={onGreen}
          className="bg-green-status hover:bg-green-status/90 h-14 text-lg font-bold text-[#17301f]"
        >
          {te("end")}
        </Button>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <Button
            type="button"
            disabled={busy || child.status === "yellow"}
            onClick={onYellow}
            className="bg-yellow-status hover:bg-yellow-status/90 h-14 text-base font-bold text-[#3a3210]"
            aria-label={t("setYellow", { name })}
          >
            {t("yellow")}
          </Button>
          {child.allowRed ? (
            <Button
              type="button"
              disabled={busy}
              onClick={onRed}
              className="bg-red-status hover:bg-red-status/90 h-14 text-base font-bold text-[#2a1a17]"
              aria-label={t("setRed", { name })}
            >
              {t("red")}
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="button"
            disabled={busy || child.status === "green"}
            onClick={onGreen}
            className="bg-green-status hover:bg-green-status/90 h-14 text-base font-bold text-[#17301f]"
            aria-label={t("setGreen", { name })}
          >
            {t("green")}
          </Button>
        </div>
      )}
    </li>
  );
}
