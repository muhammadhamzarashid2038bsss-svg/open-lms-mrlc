import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DirectorDashboard } from "@/components/director-dashboard";
import { DailyAttendanceHomeCard } from "@/components/daily-attendance-home-card";
import { Notice } from "@/components/notice";
import { LoadingLine } from "@/components/i18n/loading-line";
import { Shell } from "@/components/ui";
import { getTranslator } from "@/lib/i18n/server";
import { HeartHandshake, NotebookPen, TrendingUp, Users } from "lucide-react";
import { WelcomeBanner } from "@/src/components/ui/welcome-banner";
import { homeToneAt } from "@/src/components/ui/tones";
import { WidgetCard, WidgetLink } from "@/src/components/ui/widget-card";
import { getActor } from "@/lib/auth/actor";
import { pageGuard } from "@/lib/auth/permissions";
import { readCenterSummary } from "@/lib/data/records";

export const instant = false;

export default async function DirectorPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  return (
    <Suspense fallback={<LoadingLine label="common.loadingPage" />}>
      <DirectorHome searchParams={searchParams} />
    </Suspense>
  );
}

async function DirectorHome({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const notice = (await searchParams).notice;
  const actor = await getActor();
  const guard = pageGuard(actor, "CENTER_DIRECTOR");
  if (!guard.ok) redirect(guard.redirectTo);
  const summary = actor ? await readCenterSummary(actor) : null;
  const { t } = await getTranslator();
  const studentsTone = homeToneAt("CENTER_DIRECTOR", 1);
  const performanceTone = homeToneAt("CENTER_DIRECTOR", 2);
  const checkInsTone = homeToneAt("CENTER_DIRECTOR", 3);
  const notesTone = homeToneAt("CENTER_DIRECTOR", 4);
  return (
    <Shell title={t("home.director.overviewTitle")} lede={t("home.director.onlyThisCenter")}>
      <WelcomeBanner
        role="CENTER_DIRECTOR"
        name={actor?.displayName ?? t("home.director.fallbackName")}
        lede={t("home.director.welcomeLede")}
      />
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {actor ? <DailyAttendanceHomeCard actor={actor} role="CENTER_DIRECTOR" /> : null}
        {summary ? (
          <WidgetCard tone={studentsTone} title={t("role.STUDENT")} icon={Users}>
            {summary.learnerCount === 1
              ? t("home.director.studentsOne", { count: summary.learnerCount })
              : t("home.director.studentsMany", { count: summary.learnerCount })}
            <WidgetLink tone={studentsTone} href="/account-management">
              Account management
            </WidgetLink>
          </WidgetCard>
        ) : null}
        <WidgetCard tone={performanceTone} title={t("nav.director.performance")} icon={TrendingUp}>
          {summary
            ? t("home.director.performanceBody", {
                students:
                  summary.learnerCount === 1
                    ? t("attendance.studentsOne", { count: summary.learnerCount })
                    : t("attendance.studentsMany", { count: summary.learnerCount }),
                sections:
                  summary.sectionCount === 1
                    ? t("home.director.sectionOne", { count: summary.sectionCount })
                    : t("home.director.sectionMany", { count: summary.sectionCount }),
              })
            : t("home.director.performanceBody", { students: "", sections: "" })}
          <WidgetLink tone={performanceTone} href="/director/performance">
            {t("nav.director.performance")}
          </WidgetLink>
        </WidgetCard>
        <WidgetCard tone={checkInsTone} title={t("nav.director.check-ins")} icon={HeartHandshake}>
          {t("home.director.checkInsBody")}
          <WidgetLink tone={checkInsTone} href="/director/check-ins">
            {t("nav.director.check-ins")}
          </WidgetLink>
        </WidgetCard>
        <WidgetCard tone={notesTone} title={t("nav.director.notes")} icon={NotebookPen}>
          {t("home.director.notesBody")}
          <WidgetLink tone={notesTone} href="/director/notes">
            {t("nav.director.notes")}
          </WidgetLink>
        </WidgetCard>
      </div>
      <DirectorDashboard
        summary={
          summary
            ? {
                name: summary.name,
                learnerCount: summary.learnerCount,
                sectionCount: summary.sectionCount,
                code: summary.code,
              }
            : null
        }
        notice={notice ? <Notice fromQuery tone="info">{notice}</Notice> : null}
      />
    </Shell>
  );
}