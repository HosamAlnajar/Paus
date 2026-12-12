import { redirect } from "next/navigation";
import { getDisplay } from "@/server/display-session";
import { PairForm } from "@/components/display/pair-form";

export default async function PairPage() {
  if (await getDisplay()) redirect("/display");
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <PairForm />
    </main>
  );
}
