import { requireFamily } from "@/server/session";
import { getGuardianSnapshot } from "@/server/services/snapshot-service";
import { applyTimeouts } from "@/server/services/status-service";
import { listTaskTemplates } from "@/server/services/task-service";
import { Dashboard } from "@/components/guardian/dashboard";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const g = await requireFamily();
  await applyTimeouts(g.familyId);
  const [snapshot, templates] = await Promise.all([
    getGuardianSnapshot(g.familyId),
    listTaskTemplates(g.familyId),
  ]);
  return (
    <Dashboard
      initial={snapshot}
      templates={templates.map((t) => ({ id: t.id, title: t.title, icon: t.icon }))}
    />
  );
}
