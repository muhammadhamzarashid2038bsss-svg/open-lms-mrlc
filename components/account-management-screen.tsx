import type { ReactNode } from "react";
import { AccountList } from "@/components/account-list";
import { CreateTeacherForm } from "@/components/class-setup-forms";
import { ClassTeacherStudentPanel } from "@/components/class-teacher-student-panel";
import { GuardianManager } from "@/components/guardian-manager";
import { PasswordResetForm } from "@/components/password-reset-form";
import { PinResetForm } from "@/components/pin-reset-form";
import type { Actor } from "@/lib/auth/permissions";
import type { AccountView } from "@/lib/data/records";
import type { GuardianDesk } from "@/lib/data/guardians";

export type AccountManagementProps = {
  actor: Actor;
  accounts: AccountView[] | null;
  guardians: GuardianDesk | null;
  incomingTeachers: { id: string; name: string; centerId: string }[];
  classTeacherSection: { id: string; name: string } | null;
  classTeacherCenterCode: string | null;
  showCentrePinReset: boolean;
};

export function AccountManagementScreen({
  actor,
  accounts,
  guardians,
  incomingTeachers,
  classTeacherSection,
  classTeacherCenterCode,
  showCentrePinReset,
}: AccountManagementProps) {
  const centreWide = actor.role === "ADMIN" || actor.role === "CENTER_DIRECTOR";
  const classTeacherOnly = actor.role === "TEACHER" && classTeacherSection;

  return (
    <div className="flex flex-col gap-10">
      {(centreWide || classTeacherOnly) && (
        <section aria-labelledby="student-accounts-heading" className="flex flex-col gap-4">
          <h2 id="student-accounts-heading" className="text-xl font-semibold">
            Student accounts
          </h2>
          <p className="max-w-prose text-lg leading-7">
            Create student sign-in details and add them to a class. Removing a student from a class keeps their
            attendance, marks, and other records.
          </p>
          {classTeacherOnly && classTeacherSection ? (
            <ClassTeacherStudentPanel
              section={classTeacherSection}
              accounts={accounts ?? []}
              centerCode={classTeacherCenterCode ?? "DEMO"}
            />
          ) : null}
          {centreWide ? (
            <p className="text-lg leading-7">
              To create students in bulk or assign them to a class, open{" "}
              <a className="font-medium underline" href="/classes">
                Classes
              </a>
              . Registration forms for new families stay under Registration.
            </p>
          ) : null}
          {centreWide ? <PinResetForm showCenterCode={showCentrePinReset} /> : null}
        </section>
      )}

      {centreWide ? (
        <section aria-labelledby="teacher-accounts-heading" className="flex flex-col gap-4">
          <h2 id="teacher-accounts-heading" className="text-xl font-semibold">
            Teacher accounts
          </h2>
          <p className="max-w-prose text-lg leading-7">
            Each teacher has their own email login. Assign class teachers and subject teachers from{" "}
            <a className="font-medium underline" href="/classes">
              Classes
            </a>
            .
          </p>
          <CreateTeacherForm />
        </section>
      ) : null}

      {centreWide && guardians ? (
        <section aria-labelledby="parent-accounts-heading" className="flex flex-col gap-4">
          <h2 id="parent-accounts-heading" className="text-xl font-semibold">
            Parent and guardian accounts
          </h2>
          <GuardianManager desk={guardians} />
        </section>
      ) : null}

      {accounts ? (
        <section aria-labelledby="existing-accounts-heading" className="flex flex-col gap-4">
          <h2 id="existing-accounts-heading" className="text-xl font-semibold">
            Existing accounts
          </h2>
          {centreWide ? <PasswordResetForm /> : null}
          <AccountList
            accounts={accounts}
            incomingTeachers={incomingTeachers}
            teacherSwitchOffEnabled={centreWide}
            blankIncomingLabel={
              actor.role === "ADMIN"
                ? "No incoming teacher — only when this centre has one director"
                : "No incoming teacher — send the reports to me"
            }
            fallbackText={
              actor.role === "ADMIN"
                ? "If you do not choose anyone, the reports go to the centre director only when that centre has exactly one active director. If it has none, or more than one, name a teacher or ask a director of that centre to switch the account off. The app does not guess."
                : "If you do not choose anyone, you receive the reports. The app does not guess."
            }
            emptyTeacherText={
              actor.role === "ADMIN"
                ? "No other active teacher is at this centre yet. Leave the choice blank only when the centre has exactly one active director."
                : "No other active teacher is at this centre yet. Leave the choice blank and you will receive the reports."
            }
          />
        </section>
      ) : null}
    </div>
  );
}