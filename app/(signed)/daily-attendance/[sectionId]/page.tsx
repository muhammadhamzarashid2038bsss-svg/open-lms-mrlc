import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DailyAttendanceSheet } from "@/components/daily-attendance-sheet";
import { Shell } from "@/components/ui";
import { getActor } from "@/lib/auth/actor";
import { homeForRole } from "@/lib/auth/permissions";
import { readDailySheet } from "@/lib/data/daily-attendance";

export const instant = false;

export default function DailyAttendanceSheetPage({ params }: { params: Promise<{ sectionId: string }> }) {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading attendance…</p>}>
      <DailyAttendanceSheetPageContent params={params} />
    </Suspense>
  );
}

async function DailyAttendanceSheetPageContent({ params }: { params: Promise<{ sectionId: string }> }) {
  const { sectionId } = await params;
  const actor = await getActor();
  if (!actor) redirect("/");
  const sheet = await readDailySheet(actor, sectionId);
  if (!sheet) redirect(homeForRole(actor.role));
  return (
    <Shell
      title="Take today's attendance"
      lede={`${sheet.sectionName}. ${sheet.takenOn}. Everyone starts as Present unless a mark is already saved.`}
      backHref={homeForRole(actor.role)}
      backLabel="Home"
    >
      <DailyAttendanceSheet
        owner={{ userId: actor.id, centerId: actor.centerId }}
        sectionId={sheet.sectionId}
        takenOn={sheet.takenOn}
        revision={sheet.revision}
        saved={sheet.saved}
        learners={sheet.learners}
      />
    </Shell>
  );
}
