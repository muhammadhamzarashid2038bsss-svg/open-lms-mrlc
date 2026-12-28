import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CreateClassForm, CreateTeacherForm } from "@/components/class-setup-forms";
import { Shell } from "@/components/ui";
import { EmptyState } from "@/src/components/ui/empty-state";
import { getActor } from "@/lib/auth/actor";
import { homeForRole } from "@/lib/auth/permissions";
import { listClasses } from "@/lib/data/class-setup";
import { listManagedCentres } from "@/lib/data/learner-groups";

export const instant = false;

export default function ClassesPage() {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading classes…</p>}>
      <ClassesHome />
    </Suspense>
  );
}

async function ClassesHome() {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (actor.role !== "CENTER_DIRECTOR" && actor.role !== "ADMIN") redirect(homeForRole(actor.role));
  const classes = (await listClasses(actor)) ?? [];
  const centres = await listManagedCentres(actor);
  return (
    <Shell title="Classes" lede="Create a class, then set it up on one page: class teacher, subjects, teachers, and students.">
      {classes.length === 0 ? (
        <EmptyState title="No classes">Create a class here. You can finish the setup without leaving the next page.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {classes.map((item) => (
            <li key={item.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-ink/15 p-4">
              <Link className="break-words text-lg font-semibold underline" href={`/classes/${item.id}`}>
                {item.name}
              </Link>
              <span>
                {item.centreName} · {item.studentCount} student{item.studentCount === 1 ? "" : "s"}
              </span>
              <span>{item.classTeacherName ? `Class teacher: ${item.classTeacherName}` : "No class teacher yet"}</span>
              <span className="break-words">{item.subjects.length > 0 ? item.subjects.join(", ") : "No subjects yet"}</span>
            </li>
          ))}
        </ul>
      )}
      <CreateClassForm centres={centres} />
      <CreateTeacherForm />
    </Shell>
  );
}
