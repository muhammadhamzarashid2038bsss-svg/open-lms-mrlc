import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/admin-dashboard";
import { DailyAttendanceHomeCard } from "@/components/daily-attendance-home-card";
import { Notice } from "@/components/notice";
import { LoadingLine } from "@/components/i18n/loading-line";
import { Shell } from "@/components/ui";
import { getTranslator } from "@/lib/i18n/server";
import { Download, Library, ScrollText, Users } from "lucide-react";
import { WelcomeBanner } from "@/src/components/ui/welcome-banner";
import { homeToneAt } from "@/src/components/ui/tones";
import { WidgetCard, WidgetLink } from "@/src/components/ui/widget-card";
import { getActor } from "@/lib/auth/actor";
import { pageGuard } from "@/lib/auth/permissions";
import { listAccounts } from "@/lib/data/records";

export const instant = false;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  return (
    <Suspense fallback={<LoadingLine label="common.loadingPage" />}>
      <AdminHome searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminHome({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const notice = (await searchParams).notice;
  const actor = await getActor();
  const guard = pageGuard(actor, "ADMIN");
  if (!guard.ok) redirect(guard.redirectTo);
  const accounts = actor ? await listAccounts(actor) : null;
  const { t } = await getTranslator();
  const accountsTone = homeToneAt("ADMIN", 1);
  const coursesTone = homeToneAt("ADMIN", 2);
  const auditTone = homeToneAt("ADMIN", 3);
  const exportTone = homeToneAt("ADMIN", 4);
  return (
    <Shell title={t("home.admin.title")} lede={t("home.admin.lede")}>
      <WelcomeBanner
        role="ADMIN"
        name={actor?.displayName ?? t("home.admin.fallbackName")}
        lede={t("home.admin.banner")}
      />
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {actor ? <DailyAttendanceHomeCard actor={actor} role="ADMIN" /> : null}
        <WidgetCard tone={accountsTone} title="Account management" icon={Users}>
          {accounts
            ? accounts.length === 1
              ? t("home.admin.accountsOne", { count: accounts.length })
              : t("home.admin.accountsMany", { count: accounts.length })
            : t("home.admin.accountsLoading")}
          <WidgetLink tone={accountsTone} href="/account-management">
            Account management
          </WidgetLink>
        </WidgetCard>
        <WidgetCard tone={coursesTone} title={t("nav.admin.courses")} icon={Library}>
          {t("home.admin.coursesBody")}
          <WidgetLink tone={coursesTone} href="/courses">
            {t("nav.admin.courses")}
          </WidgetLink>
        </WidgetCard>
        <WidgetCard tone={auditTone} title={t("nav.admin.audit")} icon={ScrollText}>
          {t("home.admin.auditBody")}
          <WidgetLink tone={auditTone} href="/audit">
            {t("nav.admin.audit")}
          </WidgetLink>
        </WidgetCard>
        <WidgetCard tone={exportTone} title={t("nav.admin.export")} icon={Download}>
          {t("home.admin.exportBody")}
          <WidgetLink tone={exportTone} href="/export">
            {t("nav.admin.export")}
          </WidgetLink>
        </WidgetCard>
      </div>
      <AdminDashboard notice={notice ? <Notice fromQuery tone="info">{notice}</Notice> : null} sections={null} />
    </Shell>
  );
}