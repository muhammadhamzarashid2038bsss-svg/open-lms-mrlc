"use client";

import { useActionState } from "react";
import { createStudentAction, withdrawClassStudentAction, type FormState } from "@/app/actions/class-setup";
import type { AccountView } from "@/lib/data/records";
import { StudentPinReset } from "@/components/pin-reset-form";
import { Alert } from "@/src/components/ui/alert";
import { Card, FormActions, FormCard, FormFields } from "@/src/components/ui/card";
import { buttonClass, inputClass, labelClass, secondaryButtonClass } from "./ui";

const initial: FormState = {};

export function ClassTeacherStudentPanel({
  section,
  accounts,
  centerCode,
}: {
  section: { id: string; name: string };
  accounts: AccountView[];
  centerCode: string;
}) {
  const [createState, createAction, createPending] = useActionState(createStudentAction, initial);
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <h3 className="text-lg font-semibold">Class: {section.name}</h3>
        <p className="text-base leading-6 text-zinc-700">
          You can only register students in this class. The app checks your class-teacher assignment on the server.
        </p>
        {accounts.length === 0 ? <p className="mt-2 text-lg">No student is in this class yet.</p> : null}
        <ul className="mt-3 flex flex-col gap-2">
          {accounts.map((account) => (
            <li key={account.id} className="flex flex-col gap-2 rounded-lg border border-ink/10 p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <p className="text-lg">
                  {account.displayName}
                  {account.learnerCode ? ` · ${account.learnerCode}` : ""}
                  {account.active ? "" : " · off"}
                </p>
                <WithdrawButton sectionId={section.id} learnerUserId={account.id} />
              </div>
              {account.learnerCode && account.active ? (
                <StudentPinReset
                  displayName={account.displayName}
                  learnerCode={account.learnerCode}
                  centerCode={centerCode}
                />
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
      <FormCard action={createAction}>
        <h3 className="text-lg font-semibold">Add a new student</h3>
        {createState.error ? (
          <Alert result variant="error" title="Not saved">
            {createState.error}
          </Alert>
        ) : null}
        <input type="hidden" name="sectionId" value={section.id} />
        <FormFields>
          <label className={labelClass}>
            Name
            <input className={inputClass} name="displayName" required />
          </label>
          <label className={labelClass}>
            Student code
            <input className={inputClass} name="learnerCode" required />
          </label>
          <label className={labelClass}>
            Age band
            <select className={inputClass} name="ageBand" required defaultValue="AGE_9_11">
              <option value="UNDER_6">Under 6</option>
              <option value="AGE_6_8">6 to 8</option>
              <option value="AGE_9_11">9 to 11</option>
              <option value="AGE_12_14">12 to 14</option>
              <option value="AGE_15_17">15 to 17</option>
              <option value="AGE_18_24">18 to 24</option>
              <option value="AGE_25_PLUS">25 or older</option>
            </select>
          </label>
          <label className={labelClass}>
            PIN
            <input className={inputClass} name="pin" required pattern="\d{4}" maxLength={4} />
          </label>
        </FormFields>
        <FormActions>
          <button className={buttonClass} type="submit" disabled={createPending}>
            Create student
          </button>
        </FormActions>
      </FormCard>
    </div>
  );
}

function WithdrawButton({ sectionId, learnerUserId }: { sectionId: string; learnerUserId: string }) {
  const [state, action, pending] = useActionState(withdrawClassStudentAction, initial);
  return (
    <form action={action} className="flex flex-col gap-1">
      <input type="hidden" name="sectionId" value={sectionId} />
      <input type="hidden" name="learnerUserId" value={learnerUserId} />
      {state.error ? (
        <p className="text-base text-red-800" role="alert">
          {state.error}
        </p>
      ) : null}
      <button className={secondaryButtonClass} type="submit" disabled={pending}>
        Remove from class
      </button>
    </form>
  );
}