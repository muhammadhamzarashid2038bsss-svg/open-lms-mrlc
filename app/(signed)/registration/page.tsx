import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Shell } from "@/components/ui";
import { EmptyState } from "@/src/components/ui/empty-state";
import { getActor } from "@/lib/auth/actor";
import { canManageRegistration, homeForRole } from "@/lib/auth/permissions";
import { listRegistrations, listUnregisteredStudents } from "@/lib/data/registration";

export const instant = false;

export default function RegistrationPage() {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading registration…</p>}>
      <RegistrationHome />
    </Suspense>
  );
}

async function RegistrationHome() {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canManageRegistration(actor)) redirect(homeForRole(actor.role));
  const rows = (await listRegistrations(actor)) ?? [];
  const waiting = (await listUnregisteredStudents(actor)) ?? [];
  return (
    <Shell title="Registration" lede="Family and student details for director and admin. One family record can cover several children.">
      <p>
        <Link className="underline" href="/registration/new">
          Add registration
        </Link>
      </p>
      {rows.length === 0 ? (
        <EmptyState title="No registration records">Add a student name and class to start. Other details can wait.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {rows.map((row) => (
            <li key={row.id} className="flex min-w-0 flex-col gap-1 rounded-xl border border-ink/15 p-4">
              <Link className="break-words text-lg font-semibold underline" href={`/registration/${row.id}`}>
                {row.displayName}
              </Link>
              <span>{row.className}</span>
              <span>{row.siblingNames.length > 0 ? `Same family: ${row.siblingNames.join(", ")}` : "No other child on this family record"}</span>
            </li>
          ))}
        </ul>
      )}
      {waiting.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Students without registration</h2>
          <ul className="grid grid-cols-1 gap-3">
            {waiting.map((student) => (
              <li key={student.learnerId} className="rounded-xl border border-ink/15 p-4">
                <Link
                  className="underline"
                  href={`/registration/new?learnerId=${student.learnerId}&sectionId=${student.sectionId}&name=${encodeURIComponent(student.displayName)}`}
                >
                  {student.displayName}
                </Link>
                <span> · {student.className}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Shell>
  );
}
