import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Shell } from "@/components/ui";
import { getActor } from "@/lib/auth/actor";
import { canOpenDailyAttendance, homeForRole } from "@/lib/auth/permissions";
import { listDailyAttendanceClasses } from "@/lib/data/daily-attendance";

export const instant = false;

export default function DailyAttendancePickerPage() {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading attendance…</p>}>
      <DailyAttendancePicker />
    </Suspense>
  );
}

async function DailyAttendancePicker() {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenDailyAttendance(actor)) redirect(homeForRole(actor.role));
  const classes = await listDailyAttendanceClasses(actor);
  if (classes.length === 1 && classes[0]) redirect(`/daily-attendance/${classes[0].id}`);
  return (
    <Shell title="Take today's attendance" lede="Choose the class." backHref={homeForRole(actor.role)} backLabel="Home">
      {classes.length === 0 ? (
        <p>No class is ready for attendance.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {classes.map((item) => (
            <li key={item.id}>
              <Link className="inline-flex min-h-12 items-center text-lg underline" href={`/daily-attendance/${item.id}`}>
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  );
}
