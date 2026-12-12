import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireFamily } from "@/server/session";
import { getGuardianSnapshot } from "@/server/services/snapshot-service";
import { Avatar } from "@/components/guardian/avatar";
import { StatusVisual } from "@/components/status-visuals/status-visual";
import { LiveRefresh } from "@/components/guardian/live-refresh";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const g = await requireFamily();
  const t = await getTranslations();
  const snapshot = await getGuardianSnapshot(g.familyId);
  return (
    <div className="flex flex-col gap-4">
      <LiveRefresh />
      <h1 className="text-2xl font-extrabold">{snapshot.familyName}</h1>
      {snapshot.children.length === 0 && (
        <p className="text-muted-foreground">
          <Link href="/app/settings#children" className="underline">
            {t("dashboard.empty")}
          </Link>
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {snapshot.children.map((c) => (
          <li key={c.id} className="bg-card flex items-center gap-3 rounded-2xl border p-4">
            <Avatar emoji={c.avatarEmoji} color={c.avatarColor} />
            <div className="flex-1">
              <div className="text-lg font-bold">{c.displayName}</div>
              <div className="text-muted-foreground text-sm">
                ⭐ {t("dashboard.stars", { count: c.starCount })}
              </div>
            </div>
            <StatusVisual theme={c.theme} status={c.status} size={56} label={t(`status.${c.status}`)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
