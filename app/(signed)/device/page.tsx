import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PhoneTools } from "@/components/phone-tools";
import { LoadingLine } from "@/components/i18n/loading-line";
import { Shell } from "@/components/ui";
import { getTranslator } from "@/lib/i18n/server";
import { getActor } from "@/lib/auth/actor";
import { homeForRole } from "@/lib/auth/permissions";

export const instant = false;

export default function DevicePage() {
  return (
    <Suspense fallback={<LoadingLine label="common.loadingPage" />}>
      <DeviceContent />
    </Suspense>
  );
}

async function DeviceContent() {
  const actor = await getActor();
  const { t } = await getTranslator();
  if (!actor) redirect("/");
  if (actor.role === "ADMIN") redirect(homeForRole(actor.role));
  return (
    <Shell title={t("device.pageTitle")} lede={t("device.pageLede")}>
      <PhoneTools userId={actor.id} centerId={actor.centerId} />
    </Shell>
  );
}