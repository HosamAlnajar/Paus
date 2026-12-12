"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PairForm() {
  const t = useTranslations("display.pair");
  const router = useRouter();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/display/pair", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, name }),
        });
        if (res.ok) {
          router.replace("/display");
          router.refresh();
          return;
        }
        setError(res.status === 429 ? t("rateLimited") : res.status === 400 ? t("invalid") : t("error"));
      } catch {
        setError(t("error"));
      }
    });
  }

  return (
    <form
      onSubmit={submit}
      className="bg-card flex w-full max-w-md flex-col gap-5 rounded-3xl border p-8 shadow-sm"
    >
      <h1 className="text-center text-3xl font-extrabold">
        <span aria-hidden>📺 </span>
        {t("title")}
      </h1>
      <p className="text-muted-foreground text-center">{t("help")}</p>
      <div className="flex flex-col gap-2">
        <Label htmlFor="code" className="text-lg">
          {t("code")}
        </Label>
        <Input
          id="code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          required
          className="h-20 text-center font-mono text-5xl tracking-[0.3em]"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="display-name">{t("name")}</Label>
        <Input
          id="display-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("namePlaceholder")}
          maxLength={40}
          className="h-14 text-lg"
        />
      </div>
      {error && (
        <p role="alert" className="text-destructive text-center font-semibold">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={pending || code.length !== 6}
        className="h-16 text-xl font-bold"
      >
        {t("submit")}
      </Button>
    </form>
  );
}
