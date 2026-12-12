import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db } from "./db";
import { AppError } from "./errors";

export type Guardian = { id: string; name: string; email: string; familyId: string | null };
export type FamilyGuardian = Guardian & { familyId: string };

/** Current guardian from the Better Auth session, or null. familyId is read fresh from the DB. */
export const getGuardian = cache(async (): Promise<Guardian | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, familyId: true },
  });
  return user;
});

/** For pages: redirects to /login if not signed in. */
export async function requireGuardian(): Promise<Guardian> {
  const g = await getGuardian();
  if (!g) redirect("/login");
  return g;
}

/** For pages: redirects to /onboarding if the guardian has no family. */
export async function requireFamily(): Promise<FamilyGuardian> {
  const g = await requireGuardian();
  if (!g.familyId) redirect("/onboarding");
  return g as FamilyGuardian;
}

/** For server actions / route handlers: throws instead of redirecting. */
export async function guardianOrThrow(): Promise<Guardian> {
  const g = await getGuardian();
  if (!g) throw new AppError("forbidden");
  return g;
}

export async function familyGuardianOrThrow(): Promise<FamilyGuardian> {
  const g = await guardianOrThrow();
  if (!g.familyId) throw new AppError("no_family");
  return g as FamilyGuardian;
}
