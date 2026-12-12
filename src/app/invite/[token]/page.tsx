import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { tokenSchema } from "@/lib/validation";
import { getGuardian } from "@/server/session";
import { getInviteInfo } from "@/server/services/invite-service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AcceptInviteButton } from "@/components/guardian/accept-invite-button";

export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const t = await getTranslations("invite");
  const valid = tokenSchema.safeParse(token).success;
  const info = valid ? await getInviteInfo(token) : null;
  const guardian = await getGuardian();
  const next = encodeURIComponent(`/invite/${token}`);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-10">
      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl font-bold">{t("title")}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!info ? (
            <p role="alert">{t("invalid")}</p>
          ) : (
            <>
              <p className="text-lg">{t("join", { family: info.familyName })}</p>
              {!guardian && (
                <>
                  <Button asChild size="lg" className="h-12 text-base">
                    <Link href={`/register?next=${next}`}>{t("registerToAccept")}</Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="h-12 text-base">
                    <Link href={`/login?next=${next}`}>{t("loginToAccept")}</Link>
                  </Button>
                </>
              )}
              {guardian?.familyId && <p role="alert">{t("alreadyInFamily")}</p>}
              {guardian && !guardian.familyId && <AcceptInviteButton token={token} />}
            </>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
