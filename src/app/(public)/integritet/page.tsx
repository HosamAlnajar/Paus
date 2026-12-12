import Link from "next/link";
import { getMessages, getTranslations } from "next-intl/server";

export default async function PrivacyPage() {
  const t = await getTranslations("privacy");
  const messages = (await getMessages()) as { privacy: { sections: { h: string; p: string }[] } };
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-12">
      <h1 className="text-4xl font-extrabold">{t("title")}</h1>
      <p className="text-lg">{t("intro")}</p>
      {messages.privacy.sections.map((s) => (
        <section key={s.h} className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">{s.h}</h2>
          <p className="leading-relaxed">{s.p}</p>
        </section>
      ))}
      <Link href="/" className="underline underline-offset-4">
        {t("back")}
      </Link>
    </main>
  );
}
