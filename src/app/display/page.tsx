import { redirect } from "next/navigation";
import { getDisplay } from "@/server/display-session";
import { getDisplaySnapshot } from "@/server/services/snapshot-service";
import { applyTimeouts } from "@/server/services/status-service";
import { DisplayApp } from "@/components/display/display-app";

export default async function DisplayPage() {
  const device = await getDisplay();
  if (!device) redirect("/display/pair");
  await applyTimeouts(device.familyId);
  const snapshot = await getDisplaySnapshot(device.familyId, device.id);
  return <DisplayApp initial={snapshot} />;
}
