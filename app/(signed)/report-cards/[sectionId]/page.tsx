import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Shell } from "@/components/ui";
import { EmptyState } from "@/src/components/ui/empty-state";
import { getActor } from "@/lib/auth/actor";
import { canOpenReportCards, homeForRole } from "@/lib/auth/permissions";
import { listReportCardStudents } from "@/lib/data/report-cards";

export const instant = false;

export default function ReportCardClassPage({ params }: { params: Promise<{ sectionId: string }> }) {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading class report cards…</p>}>
      <ClassCards params={params} />
    </Suspense>
  );
}

async function ClassCards({ params }: { params: Promise<{ sectionId: string }> }) {
  const { sectionId } = await params;
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenReportCards(actor)) redirect(homeForRole(actor.role));
  const detail = await listReportCardStudents(actor, sectionId);
  if (!detail) redirect("/report-cards");
  return (
    <Shell title={detail.className} lede="Open a student to enter marks, comments, and attitude." backHref="/report-cards" backLabel="Report cards">
      {detail.students.length === 0 ? (
        <EmptyState title="No students">Add students on the Classes page first.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {detail.students.map((student) => (
            <li key={student.learnerId} className="rounded-xl border border-ink/15 p-4">
              <Link className="break-words text-lg font-semibold underline" href={`/report-cards/${sectionId}/${student.learnerId}`}>
                {student.displayName}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  );
}
