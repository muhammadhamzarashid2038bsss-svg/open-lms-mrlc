import { Suspense } from "react";
import { redirect } from "next/navigation";
import { RegistrationForm } from "@/components/registration-form";
import { Shell } from "@/components/ui";
import { getActor } from "@/lib/auth/actor";
import { canOpenStudentRegistration, homeForRole } from "@/lib/auth/permissions";
import { registrationChoices } from "@/lib/data/registration";

export const instant = false;

export default function NewRegistrationPage({
  searchParams,
}: {
  searchParams: Promise<{ learnerId?: string; sectionId?: string; name?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading registration…</p>}>
      <NewRegistration searchParams={searchParams} />
    </Suspense>
  );
}

async function NewRegistration({
  searchParams,
}: {
  searchParams: Promise<{ learnerId?: string; sectionId?: string; name?: string }>;
}) {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenStudentRegistration(actor)) redirect(homeForRole(actor.role));
  const choices = await registrationChoices(actor);
  if (!choices) redirect(homeForRole(actor.role));
  const query = await searchParams;
  return (
    <Shell title="New registration" lede="Attach this form to a student already in a class, or add a new student with a name and class." backHref="/registration" backLabel="Registration">
      <RegistrationForm
        choices={choices}
        presetLearnerId={query.learnerId}
        presetSectionId={query.sectionId}
        presetName={query.name}
      />
    </Shell>
  );
}
