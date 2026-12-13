import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getGuardian } from "@/server/session";
import { safeNextPath } from "@/lib/validation";

export default async function Page({ searchParams }: PageProps<"/register">) {
  const guardian = await getGuardian();
  if (guardian) {
    const next = (await searchParams).next;
    if (typeof next === "string" && next !== "/app") redirect(safeNextPath(next));
    redirect(guardian.familyId ? "/app" : "/onboarding");
  }
  return (
    <Suspense>
      <AuthForm mode="register" />
    </Suspense>
  );
}
