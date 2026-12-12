import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";

export default async function LandingPage() {
  const t = await getTranslations("landing");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-8 px-6 py-16 text-center">
      <div className="text-7xl" aria-hidden>
        🌿
      </div>
      <h1 className="text-5xl font-extrabold tracking-tight">Paus</h1>
      <p className="text-xl font-semibold">{t("tagline")}</p>
      <p className="text-muted-foreground text-lg leading-relaxed">{t("intro")}</p>
      <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <Button asChild size="lg" className="h-12 text-base">
          <Link href="/register">{t("register")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-12 text-base">
          <Link href="/login">{t("login")}</Link>
        </Button>
      </div>
      <div className="flex gap-6 text-sm">
        <Link href="/display" className="underline underline-offset-4">
          {t("openDisplay")}
        </Link>
        <Link href="/integritet" className="underline underline-offset-4">
          {t("privacy")}
        </Link>
      </div>
    </main>
  );
}
