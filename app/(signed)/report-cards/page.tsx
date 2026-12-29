import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Shell } from "@/components/ui";
import { EmptyState } from "@/src/components/ui/empty-state";
import { getActor } from "@/lib/auth/actor";
import { canOpenReportCards, homeForRole } from "@/lib/auth/permissions";
import { listReportCardClasses } from "@/lib/data/report-cards";

export const instant = false;

export default function ReportCardsPage() {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading report cards…</p>}>
      <ReportCardsHome />
    </Suspense>
  );
}

async function ReportCardsHome() {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenReportCards(actor)) redirect(homeForRole(actor.role));
  const classes = (await listReportCardClasses(actor)) ?? [];
  return (
    <Shell title="Report cards" lede="The class teacher enters marks for each student. Print uses the browser print dialog.">
      {classes.length === 0 ? (
        <EmptyState title="No classes">A class teacher sees their own class here. A director sees every class.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {classes.map((item) => (
            <li key={item.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-ink/15 p-4">
              <Link className="break-words text-lg font-semibold underline" href={`/report-cards/${item.id}`}>
                {item.name}
              </Link>
              <span>
                {item.centreName} · {item.studentCount} {item.studentCount === 1 ? "student" : "students"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  );
}
