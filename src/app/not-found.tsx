import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="mx-auto flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <span aria-hidden className="text-6xl">
        🌿
      </span>
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p>{t("text")}</p>
      <Link href="/" className="underline underline-offset-4">
        {t("home")}
      </Link>
    </main>
  );
}
