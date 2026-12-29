import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ReportCardForm } from "@/components/report-card-form";
import { Shell } from "@/components/ui";
import { getActor } from "@/lib/auth/actor";
import { canOpenReportCards, homeForRole } from "@/lib/auth/permissions";
import { readReportCard } from "@/lib/data/report-cards";

export const instant = false;

export default function ReportCardStudentPage({
  params,
}: {
  params: Promise<{ sectionId: string; learnerId: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading report card…</p>}>
      <StudentCard params={params} />
    </Suspense>
  );
}

async function StudentCard({ params }: { params: Promise<{ sectionId: string; learnerId: string }> }) {
  const { sectionId, learnerId } = await params;
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenReportCards(actor)) redirect(homeForRole(actor.role));
  const card = await readReportCard(actor, sectionId, learnerId);
  if (!card) redirect("/report-cards");
  return (
    <Shell
      title={card.displayName}
      lede={`${card.className} · ${card.academicYear}`}
      backHref={`/report-cards/${sectionId}`}
      backLabel={card.className}
    >
      <p>
        <Link className="underline" href={`/report-cards/${sectionId}/${learnerId}/print`}>
          Print this year
        </Link>
      </p>
      <ReportCardForm card={card} />
    </Shell>
  );
}
