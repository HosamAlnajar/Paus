import { getTranslations } from "next-intl/server";
import { requireFamily } from "@/server/session";
import { getFamily, listGuardians } from "@/server/services/family-service";
import { listChildren } from "@/server/services/child-service";
import { listDisplays } from "@/server/services/display-service";
import { listTaskTemplates } from "@/server/services/task-service";
import { FamilySettingsForm } from "@/components/guardian/settings/family-settings-form";
import { InviteSection } from "@/components/guardian/settings/invite-section";
import { ChildrenSection } from "@/components/guardian/settings/children-section";
import { DisplaysSection } from "@/components/guardian/settings/displays-section";
import { TemplatesSection } from "@/components/guardian/settings/templates-section";
import { DeleteFamilySection } from "@/components/guardian/settings/delete-family-section";
import { LiveRefresh } from "@/components/guardian/live-refresh";
import type { AvatarColor, Theme } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const g = await requireFamily();
  const t = await getTranslations("settings");
  const [family, guardians, children, displays, templates] = await Promise.all([
    getFamily(g.familyId),
    listGuardians(g.familyId),
    listChildren(g.familyId),
    listDisplays(g.familyId),
    listTaskTemplates(g.familyId),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <LiveRefresh />
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <FamilySettingsForm
        initial={{
          name: family.name,
          yellowAutoClearMinutes: family.yellowAutoClearMinutes,
          redReminderMinutes: family.redReminderMinutes,
        }}
      />
      <InviteSection guardians={guardians.map((u) => ({ id: u.id, name: u.name }))} />
      <ChildrenSection
        items={children.map((c) => ({
          id: c.id,
          input: {
            displayName: c.displayName,
            avatarEmoji: c.avatarEmoji as never,
            avatarColor: c.avatarColor as AvatarColor,
            birthYear: c.birthYear,
            theme: c.theme as Theme,
            allowRed: c.allowRed,
            lowStimulation: c.lowStimulation,
          },
        }))}
      />
      <DisplaysSection
        now={new Date().toISOString()}
        items={displays.map((d) => ({
          id: d.id,
          name: d.name,
          lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
        }))}
      />
      <TemplatesSection
        items={templates.map((tp) => ({ id: tp.id, title: tp.title, icon: tp.icon }))}
      />
      <DeleteFamilySection familyName={family.name} />
    </div>
  );
}
