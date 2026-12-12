import { requireFamily } from "@/server/session";
import { getGuardianSnapshot } from "@/server/services/snapshot-service";
import { listTaskTemplates } from "@/server/services/task-service";
import { PauseFlow } from "@/components/guardian/pause-flow";

export const dynamic = "force-dynamic";

export default async function PausePage() {
  const g = await requireFamily();
  const [snapshot, templates] = await Promise.all([
    getGuardianSnapshot(g.familyId),
    listTaskTemplates(g.familyId),
  ]);
  return (
    <PauseFlow
      childList={snapshot.children}
      templates={templates.map((t) => ({ id: t.id, title: t.title, icon: t.icon }))}
    />
  );
}
