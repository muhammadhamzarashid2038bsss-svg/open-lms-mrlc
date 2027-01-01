import { Suspense } from "react";
import { redirect } from "next/navigation";
import { TeacherHome } from "@/components/teacher-home";
import { DailyAttendanceHomeCard } from "@/components/daily-attendance-home-card";
import { LoadingLine } from "@/components/i18n/loading-line";
import { Shell } from "@/components/ui";
import { getTranslator } from "@/lib/i18n/server";
import { BookOpen, ClipboardCheck, FileText, Library, PenLine, Scale } from "lucide-react";
import { WelcomeBanner } from "@/src/components/ui/welcome-banner";
import { homeToneAt } from "@/src/components/ui/tones";
import { WidgetCard, WidgetLink } from "@/src/components/ui/widget-card";
import { getActor } from "@/lib/auth/actor";
import { canOpenAccountManagement, pageGuard } from "@/lib/auth/permissions";

export const instant = false;

export default async function TeacherPage() {
  return (
    <Suspense fallback={<LoadingLine label="common.loadingPage" />}>
      <TeacherPageContent />
    </Suspense>
  );
}

async function TeacherPageContent() {
  const actor = await getActor();
  const guard = pageGuard(actor, "TEACHER");
  if (!guard.ok) redirect(guard.redirectTo);
  const { t } = await getTranslator();
  const classTeacherHome = Boolean(actor && canOpenAccountManagement(actor));
  const sectionsTone = homeToneAt("TEACHER", 1);
  const homeworkTone = homeToneAt("TEACHER", 2);
  const materialsTone = homeToneAt("TEACHER", 3);
  const myStudentsTone = classTeacherHome ? homeToneAt("TEACHER", 4) : null;
  const registrationTone = classTeacherHome ? homeToneAt("TEACHER", 5) : null;
  const recordsTone = homeToneAt("TEACHER", classTeacherHome ? 6 : 4);
  const conflictsTone = homeToneAt("TEACHER", classTeacherHome ? 7 : 5);
  return (
    <Shell title={t("nav.teacher.home")} srOnlyTitle>
      <WelcomeBanner
        role="TEACHER"
        name={actor?.displayName ?? t("home.teacher.fallbackName")}
        lede={t("home.teacher.lede")}
      />
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {actor ? <DailyAttendanceHomeCard actor={actor} role="TEACHER" /> : null}
        <WidgetCard tone={sectionsTone} title={t("nav.teacher.sections")} icon={BookOpen}>
          Open your classes and the subjects you teach.
          <WidgetLink tone={sectionsTone} href="/teacher/sections">
            {t("nav.teacher.sections")}
          </WidgetLink>
        </WidgetCard>
        <WidgetCard tone={homeworkTone} title="Homework" icon={FileText}>
          Review homework through your classes.
          <WidgetLink tone={homeworkTone} href="/teacher/sections">
            My classes
          </WidgetLink>
        </WidgetCard>
        <WidgetCard tone={materialsTone} title={t("nav.teacher.materials")} icon={Library}>
          Course files and learning resources.
          <WidgetLink tone={materialsTone} href="/courses">
            {t("nav.teacher.materials")}
          </WidgetLink>
        </WidgetCard>
        {myStudentsTone ? (
          <WidgetCard tone={myStudentsTone} title="My students" icon={ClipboardCheck}>
            Create student sign-in accounts and manage your class list.
            <WidgetLink tone={myStudentsTone} href="/account-management">
              Account management
            </WidgetLink>
          </WidgetCard>
        ) : null}
        {registrationTone ? (
          <WidgetCard tone={registrationTone} title="Student registration" icon={ClipboardCheck}>
            Complete student and family registration details for your class.
            <WidgetLink tone={registrationTone} href="/registration">
              Open registration
            </WidgetLink>
          </WidgetCard>
        ) : null}
        <WidgetCard tone={recordsTone} title={t("nav.teacher.records")} icon={PenLine}>
          {t("home.teacher.recordsBody")}
          <WidgetLink tone={recordsTone} href="/teacher/records">
            {t("nav.teacher.records")}
          </WidgetLink>
        </WidgetCard>
        <WidgetCard tone={conflictsTone} title={t("nav.teacher.conflicts")} icon={Scale}>
          {t("home.teacher.conflictsBody")}
          <WidgetLink tone={conflictsTone} href="/teacher/conflicts">
            {t("nav.teacher.conflicts")}
          </WidgetLink>
        </WidgetCard>
      </div>
      <TeacherHome pin={null} phone={null} />
    </Shell>
  );
}