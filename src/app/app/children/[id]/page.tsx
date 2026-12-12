import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { idSchema } from "@/lib/validation";
import { requireFamily } from "@/server/session";
import { getGuardianChild } from "@/server/services/snapshot-service";
import { applyTimeouts } from "@/server/services/status-service";
import { listStars } from "@/server/services/star-service";
import { listRecentEpisodes } from "@/server/services/history-service";
import { listTaskTemplates } from "@/server/services/task-service";
import { Avatar } from "@/components/guardian/avatar";
import { StatusVisual } from "@/components/status-visuals/status-visual";
import { LiveRefresh } from "@/components/guardian/live-refresh";
import { ChildControls } from "@/components/guardian/child-controls";
import { Section } from "@/components/guardian/settings/section";
import type { EndReason } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function ChildPage({ params }: PageProps<"/app/children/[id]">) {
  const g = await requireFamily();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  await applyTimeouts(g.familyId);
  const child = await getGuardianChild(g.familyId, id);
  if (!child) notFound();
  const [stars, episodes, templates] = await Promise.all([
    listStars(g.familyId, id, 50),
    listRecentEpisodes(g.familyId, id, 20),
    listTaskTemplates(g.familyId),
  ]);
  const t = await getTranslations("childPage");
  const ts = await getTranslations("status");
  const format = await getFormatter();

  return (
    <div className="flex flex-col gap-5">
      <LiveRefresh />
      <div className={`flex items-center gap-4 ${child.lowStimulation ? "low-stim" : ""}`}>
        <Avatar emoji={child.avatarEmoji} color={child.avatarColor} size={64} />
        <div className="flex-1">
          <h1 className="text-3xl font-extrabold">{child.displayName}</h1>
          <p className="font-semibold">
            {ts(child.status)} · ⭐ {child.starCount}
          </p>
        </div>
        <StatusVisual theme={child.theme} status={child.status} size={80} label={ts(child.status)} />
      </div>

      <ChildControls
        child={child}
        templates={templates.map((x) => ({ id: x.id, title: x.title, icon: x.icon }))}
      />

      <Section title={t("currentEpisode")}>
        {!child.episode ? (
          <p className="text-muted-foreground">{t("noEpisode")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <p>
              <strong>{ts(child.episode.status)}</strong> ·{" "}
              {format.relativeTime(new Date(child.episode.startedAt))}
              {child.episode.startedByName && ` · ${t("startedBy", { name: child.episode.startedByName })}`}
            </p>
            {child.episode.note && (
              <p className="bg-muted rounded-xl p-3 text-sm">
                <span className="font-semibold">{t("note")}: </span>
                {child.episode.note}
              </p>
            )}
            {child.tasks.length > 0 && (
              <ul className="flex flex-col gap-1">
                {child.tasks.map((task) => (
                  <li key={task.id} className="flex items-center gap-2">
                    <span aria-hidden>{task.icon}</span>
                    <span className="flex-1">{task.title}</span>
                    <span className="text-muted-foreground text-sm">{t(`taskStates.${task.state}`)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Section>

      <Section title={t("stars")}>
        {stars.length === 0 ? (
          <p className="text-muted-foreground">{t("starsEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {stars.map((s) => (
              <li key={s.id} className="flex gap-2">
                <span aria-hidden>⭐</span>
                <span className="flex-1">
                  {s.reason ?? ""}
                  <span className="text-muted-foreground text-sm">
                    {s.reason ? " · " : ""}
                    {format.dateTime(s.createdAt, { dateStyle: "short", timeStyle: "short" })}
                    {s.givenByName && ` · ${t("givenBy", { name: s.givenByName })}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t("recent")}>
        {episodes.length === 0 ? (
          <p className="text-muted-foreground">{t("recentEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {episodes.map((e) => {
              const mins = e.endedAt
                ? Math.max(1, Math.round((e.endedAt.getTime() - e.startedAt.getTime()) / 60_000))
                : null;
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <StatusVisual theme={child.theme} status={e.status as "yellow" | "red"} size={24} />
                  <span className="font-semibold">{ts(e.status as "yellow" | "red")}</span>
                  <span>{format.dateTime(e.startedAt, { dateStyle: "short", timeStyle: "short" })}</span>
                  <span className="text-muted-foreground">
                    {e.endReason ? t(`endReasons.${e.endReason as EndReason}`) : t("ongoing")}
                    {mins !== null && ` · ${t("duration", { minutes: mins })}`}
                  </span>
                  {e.tasks.length > 0 && <span aria-hidden>{e.tasks.map((x) => x.icon).join(" ")}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Link href="/app/settings#children" className="text-sm underline underline-offset-4">
        {t("edit")}
      </Link>
    </div>
  );
}
