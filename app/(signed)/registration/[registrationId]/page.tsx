import { Suspense } from "react";
import { redirect } from "next/navigation";
import { RegistrationForm } from "@/components/registration-form";
import { Shell } from "@/components/ui";
import { getActor } from "@/lib/auth/actor";
import { canOpenStudentRegistration, homeForRole } from "@/lib/auth/permissions";
import { readRegistration, registrationChoices } from "@/lib/data/registration";

export const instant = false;

export default function RegistrationDetailPage({ params }: { params: Promise<{ registrationId: string }> }) {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading registration…</p>}>
      <RegistrationDetail params={params} />
    </Suspense>
  );
}

async function RegistrationDetail({ params }: { params: Promise<{ registrationId: string }> }) {
  const { registrationId } = await params;
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenStudentRegistration(actor)) redirect(homeForRole(actor.role));
  const [detail, choices] = await Promise.all([readRegistration(actor, registrationId), registrationChoices(actor)]);
  if (!detail || !choices) redirect("/registration");
  return (
    <Shell title={detail.displayName} lede={`${detail.className}. Identity numbers stay hidden until you click Show.`} backHref="/registration" backLabel="Registration">
      <RegistrationForm choices={choices} detail={detail} />
    </Shell>
  );
}
