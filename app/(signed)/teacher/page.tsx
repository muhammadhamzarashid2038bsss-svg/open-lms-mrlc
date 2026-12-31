import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PhoneTools } from "@/components/phone-tools";
import { PinResetForm } from "@/components/pin-reset-form";
import { TeacherHome } from "@/components/teacher-home";
import { LoadingLine } from "@/components/i18n/loading-line";
import { Shell } from "@/components/ui";
import { getTranslator } from "@/lib/i18n/server";
import { PenLine, Scale, Smartphone } from "lucide-react";
import { WelcomeBanner } from "@/src/components/ui/welcome-banner";
import { homeToneAt } from "@/src/components/ui/tones";
import { WidgetCard, WidgetLink } from "@/src/components/ui/widget-card";
import { getActor } from "@/lib/auth/actor";
import { pageGuard } from "@/lib/auth/permissions";
import { DailyAttendanceHomeButton } from "@/components/daily-attendance-home";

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
  const recordsTone = homeToneAt("TEACHER", 2);
  const conflictsTone = homeToneAt("TEACHER", 3);
  return (
    <Shell title={t("nav.teacher.home")} srOnlyTitle>
      <WelcomeBanner
        role="TEACHER"
        name={actor?.displayName ?? t("home.teacher.fallbackName")}
        lede={t("home.teacher.lede")}
      />
      {actor ? <DailyAttendanceHomeButton actor={actor} /> : null}
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
        <WidgetCard tone="plain" title={t("nav.teacher.phone")} icon={Smartphone}>
          {t("home.teacher.phoneBody")}
          <WidgetLink tone="plain" href="#this-phone">
            {t("nav.teacher.phone")}
          </WidgetLink>
        </WidgetCard>
      </div>
      <TeacherHome
        pin={<PinResetForm showCenterCode={false} />}
        phone={actor ? <PhoneTools userId={actor.id} centerId={actor.centerId} /> : null}
      />
    </Shell>
  );
}
