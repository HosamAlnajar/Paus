"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { safeNextPath } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    setError(null);
    startTransition(async () => {
      const res =
        mode === "login"
          ? await authClient.signIn.email({ email, password })
          : await authClient.signUp.email({ email, password, name });
      if (res.error) {
        if (res.error.status === 429) setError(t("rateLimited"));
        else setError(mode === "login" ? t("loginFailed") : t("registerFailed"));
        return;
      }
      router.replace(mode === "register" && next === "/app" ? "/onboarding" : next);
      router.refresh();
    });
  }

  const otherHref = `${mode === "login" ? "/register" : "/login"}${
    next !== "/app" ? `?next=${encodeURIComponent(next)}` : ""
  }`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl font-bold">
            {mode === "login" ? t("loginTitle") : t("registerTitle")}
          </h1>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate={false}>
          {mode === "register" && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">{t("name")}</Label>
              <Input id="name" name="name" autoComplete="given-name" required maxLength={60} className="h-12" />
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">{t("email")}</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} className="h-12" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">{t("password")}</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={8}
              maxLength={128}
              aria-describedby={mode === "register" ? "password-hint" : undefined}
              className="h-12"
            />
            {mode === "register" && (
              <p id="password-hint" className="text-muted-foreground text-sm">
                {t("passwordHint")}
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="text-destructive text-sm font-semibold">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
            {mode === "login" ? t("submitLogin") : t("submitRegister")}
          </Button>
        </form>
        <p className="text-muted-foreground mt-6 text-center text-sm">
          {mode === "login" ? t("noAccount") : t("haveAccount")}{" "}
          <Link href={otherHref} className="text-foreground font-semibold underline underline-offset-4">
            {mode === "login" ? t("registerTitle") : t("loginTitle")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
