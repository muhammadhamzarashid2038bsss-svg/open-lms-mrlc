import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Nunito_Sans, Zilla_Slab } from "next/font/google";
import { ReportCardPrintView } from "@/components/report-card-print";
import { getActor } from "@/lib/auth/actor";
import { canOpenReportCards, homeForRole } from "@/lib/auth/permissions";
import { readReportCardPrint } from "@/lib/data/report-cards";

// These two faces match the booklet design. next/font stores the files with
// the app, so a print page does not call Google while a teacher is online.
const bookletSans = Nunito_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
  variable: "--font-mrlc-sans",
});

const bookletSerif = Zilla_Slab({
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
  variable: "--font-mrlc-serif",
});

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
    <main id="main-content" className={`${bookletSans.variable} ${bookletSerif.variable} min-h-dvh w-full bg-white text-zinc-950`}>
      <p className="px-4 py-3 text-base leading-6 print:hidden">
        This page uses the browser print dialog. The app cannot tell whether a PDF was saved.
      </p>
      <ReportCardPrintView card={card} />
    </main>
  );
}
