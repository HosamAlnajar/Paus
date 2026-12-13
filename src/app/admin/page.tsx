import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireAdmin } from "@/server/session";
import { getAdminOverview } from "@/server/services/admin-service";
import { Section } from "@/components/guardian/settings/section";

export const dynamic = "force-dynamic";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminPage() {
  const admin = await requireAdmin();
  const t = await getTranslations("admin");
  const format = await getFormatter();
  const data = await getAdminOverview();
  const when = (d: Date | null) =>
    d ? format.dateTime(d, { dateStyle: "short", timeStyle: "short" }) : t("never");

  const totals = [
    ["users", data.totals.users],
    ["newUsers", data.totals.newUsersLast7Days],
    ["families", data.totals.families],
    ["children", data.totals.children],
    ["displays", data.totals.displays],
  ] as const;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-extrabold">{t("title")}</h1>
        <Link href={admin.familyId ? "/app" : "/onboarding"} className="underline underline-offset-4">
          {t("back")}
        </Link>
      </div>
      <p className="text-muted-foreground">{t("intro")}</p>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {totals.map(([key, value]) => (
          <div key={key} className="bg-card rounded-2xl border p-4">
            <dt className="text-muted-foreground text-sm">{t(`totals.${key}`)}</dt>
            <dd className="text-3xl font-extrabold" data-testid={`total-${key}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <Section title={t("users")}>
        {data.users.length === 0 ? (
          <p className="text-muted-foreground">{t("empty")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm" data-testid="admin-users">
              <thead>
                <tr className="border-b">
                  <th className="py-2 pr-3">{t("col.name")}</th>
                  <th className="py-2 pr-3">{t("col.email")}</th>
                  <th className="py-2 pr-3">{t("col.created")}</th>
                  <th className="py-2 pr-3">{t("col.family")}</th>
                  <th className="py-2">{t("col.lastActive")}</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-semibold">
                      {u.name}
                      {u.isAdmin && (
                        <span className="bg-accent ml-2 rounded-full px-2 text-xs">{t("adminBadge")}</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 break-all">{u.email}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{when(u.createdAt)}</td>
                    <td className="py-2 pr-3">{u.familyName ?? <span className="text-muted-foreground">{t("noFamily")}</span>}</td>
                    <td className="py-2 whitespace-nowrap">{when(u.lastActiveAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title={t("families")}>
        {data.families.length === 0 ? (
          <p className="text-muted-foreground">{t("empty")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-2 pr-3">{t("col.name")}</th>
                  <th className="py-2 pr-3">{t("col.created")}</th>
                  <th className="py-2 pr-3">{t("col.guardians")}</th>
                  <th className="py-2 pr-3">{t("col.children")}</th>
                  <th className="py-2">{t("col.displays")}</th>
                </tr>
              </thead>
              <tbody>
                {data.families.map((f) => (
                  <tr key={f.id} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-semibold">{f.name}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{when(f.createdAt)}</td>
                    <td className="py-2 pr-3">{f.guardians}</td>
                    <td className="py-2 pr-3">{f.children}</td>
                    <td className="py-2">{f.displays}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </main>
  );
}
