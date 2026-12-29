import Link from "next/link";
import type { Actor } from "@/lib/auth/permissions";
import { listDailyAttendanceClasses } from "@/lib/data/daily-attendance";

export async function DailyAttendanceHomeButton({ actor }: { actor: Actor }) {
  const classes = await listDailyAttendanceClasses(actor);
  if (classes.length === 0) return null;
  const href = classes.length === 1 ? `/daily-attendance/${classes[0]?.id}` : "/daily-attendance";
  return (
    <p className="mb-4">
      <Link
        href={href}
        className="inline-flex min-h-14 w-full items-center justify-center rounded-xl bg-ink px-4 py-3 text-lg font-semibold text-page sm:w-auto"
      >
        Take today's attendance
      </Link>
    </p>
  );
}
