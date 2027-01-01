import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AccountManagementScreen } from "@/components/account-management-screen";
import { LoadingLine } from "@/components/i18n/loading-line";
import { Shell } from "@/components/ui";
import { getActor } from "@/lib/auth/actor";
import { canOpenAccountManagement, homeForRole } from "@/lib/auth/permissions";
import { listReassignmentChoices } from "@/lib/data/handoff";
import { listGuardianDesk } from "@/lib/data/guardians";
import { listAccounts } from "@/lib/data/records";
import { prisma } from "@/lib/db";

export const instant = false;

export default function AccountManagementPage() {
  return (
    <Suspense fallback={<LoadingLine label="common.loadingPage" />}>
      <AccountManagementContent />
    </Suspense>
  );
}

async function AccountManagementContent() {
  const actor = await getActor();
  if (!actor || !canOpenAccountManagement(actor)) {
    redirect(actor ? homeForRole(actor.role) : "/");
  }
  const accounts = await listAccounts(actor);
  const guardians =
    actor.role === "ADMIN" || actor.role === "CENTER_DIRECTOR" ? await listGuardianDesk(actor) : null;
  const staffing =
    actor.role === "ADMIN" || actor.role === "CENTER_DIRECTOR" ? await listReassignmentChoices(actor) : null;
  let classTeacherSection: { id: string; name: string } | null = null;
  let classTeacherCenterCode: string | null = null;
  if (actor.role === "TEACHER" && actor.classTeacherSectionIds.length > 0) {
    const section = await prisma.section.findFirst({
      where: { id: { in: actor.classTeacherSectionIds }, centerId: actor.centerId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    classTeacherSection = section;
    const center = await prisma.center.findUnique({
      where: { id: actor.centerId },
      select: { code: true },
    });
    classTeacherCenterCode = center?.code ?? null;
  }
  return (
    <Shell
      title="Account management"
      lede="Create and manage sign-in accounts. Class teachers can manage students in their own class only."
    >
      <AccountManagementScreen
        actor={actor}
        accounts={accounts}
        guardians={guardians}
        incomingTeachers={staffing?.teachers ?? []}
        classTeacherSection={classTeacherSection}
        classTeacherCenterCode={classTeacherCenterCode}
        showCentrePinReset={actor.role === "ADMIN"}
      />
    </Shell>
  );
}