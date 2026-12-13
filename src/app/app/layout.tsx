import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireFamily } from "@/server/session";
import { LogoutButton } from "@/components/guardian/logout-button";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const guardian = await requireFamily();
  const t = await getTranslations("nav");
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        {t("skipToContent")}
      </a>
      <header className="bg-background/90 sticky top-0 z-30 border-b backdrop-blur">
        <nav className="mx-auto flex max-w-3xl items-center gap-1 px-3 py-2">
          <Link href="/app" className="mr-auto flex items-center gap-1 px-2 text-xl font-extrabold">
            <span aria-hidden>🌿</span> Paus
          </Link>
          <Link href="/app" className="hover:bg-muted rounded-lg px-3 py-3 text-sm font-semibold">
            {t("home")}
          </Link>
          <Link
            href="/app/settings"
            className="hover:bg-muted rounded-lg px-3 py-3 text-sm font-semibold"
          >
            {t("settings")}
          </Link>
          {guardian.role === "admin" && (
            <Link href="/admin" className="hover:bg-muted rounded-lg px-3 py-3 text-sm font-semibold">
              {t("admin")}
            </Link>
          )}
          <LogoutButton label={t("logout")} />
        </nav>
      </header>
      <div id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-4 pb-32">
        {children}
      </div>
    </div>
  );
}
