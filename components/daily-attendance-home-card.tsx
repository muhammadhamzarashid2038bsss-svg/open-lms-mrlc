import { ClipboardCheck } from "lucide-react";
import type { Actor } from "@/lib/auth/permissions";
import { listDailyAttendanceClasses, readDailySheet } from "@/lib/data/daily-attendance";
import { WidgetCard, WidgetLink } from "@/src/components/ui/widget-card";
import { homeToneAt } from "@/src/components/ui/tones";

function attendanceSummary(sheet: Awaited<ReturnType<typeof readDailySheet>>): string | null {
  if (!sheet) return null;
  const total = sheet.learners.length;
  if (total === 0) return "No students enrolled in this class yet.";
  if (sheet.saved) return `Today's attendance is saved for ${total} student${total === 1 ? "" : "s"}.`;
  return "Today's register is not saved yet.";
}

export async function DailyAttendanceHomeCard({ actor, role }: { actor: Actor; role: "TEACHER" | "CENTER_DIRECTOR" | "ADMIN" }) {
  const classes = await listDailyAttendanceClasses(actor);
  if (classes.length === 0) return null;
  const tone = homeToneAt(role, 0);
  const primary = classes[0];
  if (!primary) return null;
  const href = classes.length === 1 ? `/daily-attendance/${primary.id}` : "/daily-attendance";
  const sheet = classes.length === 1 ? await readDailySheet(actor, primary.id) : null;
  const summary = classes.length === 1 ? attendanceSummary(sheet) : `${classes.length} classes — open the register for today.`;
  return (
    <WidgetCard tone={tone} title={"Take today's attendance"} icon={ClipboardCheck}>
      {summary}
      <WidgetLink tone={tone} href={href}>
        Open attendance
      </WidgetLink>
    </WidgetCard>
  );
}