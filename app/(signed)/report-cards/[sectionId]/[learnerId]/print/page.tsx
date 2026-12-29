import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ReportCardPrintView } from "@/components/report-card-print";
import { getActor } from "@/lib/auth/actor";
import { canOpenReportCards, homeForRole } from "@/lib/auth/permissions";
import { readReportCardPrint } from "@/lib/data/report-cards";

export const instant = false;

export default function ReportCardPrintPage({
  params,
}: {
  params: Promise<{ sectionId: string; learnerId: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading the printable report card…</p>}>
      <Printable params={params} />
    </Suspense>
  );
}

async function Printable({ params }: { params: Promise<{ sectionId: string; learnerId: string }> }) {
  const { sectionId, learnerId } = await params;
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenReportCards(actor)) redirect(homeForRole(actor.role));
  const card = await readReportCardPrint(actor, sectionId, learnerId);
  if (!card) redirect("/report-cards");
  return (
    <main id="main-content" className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-4 bg-white px-4 py-6 text-zinc-950">
      <p className="text-base leading-6 print:hidden">
        This page uses the browser print dialog. The app cannot tell whether a PDF was saved.
      </p>
      <ReportCardPrintView card={card} />
    </main>
  );
}
