import { requireGuardian } from "@/server/session";
import { db } from "@/server/db";
import { Onboarding } from "@/components/guardian/onboarding";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const g = await requireGuardian();
  let step: "family" | "child" | "display" = "family";
  if (g.familyId) {
    const children = await db.child.count({ where: { familyId: g.familyId } });
    // A finished onboarding lands on the "connect a display" step (re-renders keep client state).
    step = children > 0 ? "display" : "child";
  }
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-5 py-10">
      <Onboarding initialStep={step} />
    </main>
  );
}
