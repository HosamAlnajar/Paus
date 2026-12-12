"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errorPage");
  return (
    <main className="mx-auto flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <span aria-hidden className="text-6xl">
        🌧️
      </span>
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p>{t("text")}</p>
      <Button size="lg" className="h-12 px-8" onClick={reset}>
        {t("retry")}
      </Button>
    </main>
  );
}
