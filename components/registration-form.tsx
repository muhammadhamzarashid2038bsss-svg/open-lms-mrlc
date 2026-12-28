"use client";

import { useActionState } from "react";
import { saveRegistrationAction, type FormState } from "@/app/actions/registration";
import { HiddenIdField } from "@/components/hidden-id-field";
import { Alert } from "@/src/components/ui/alert";
import { FormActions, FormCard, FormFields } from "@/src/components/ui/card";
import type { RegistrationChoices, RegistrationDetail } from "@/lib/data/registration";
import { buttonClass, inputClass, labelClass } from "./ui";

const initial: FormState = {};

function TextField({
  name,
  label,
  defaultValue,
  required,
  type = "text",
}: {
  name: string;
  label: string;
  defaultValue?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className={labelClass}>
      {label}
      <input className={inputClass} name={name} type={type} required={required} defaultValue={defaultValue} />
    </label>
  );
}

export function RegistrationForm({
  choices,
  detail,
  presetLearnerId,
  presetSectionId,
  presetName,
}: {
  choices: RegistrationChoices;
  detail?: RegistrationDetail;
  presetLearnerId?: string;
  presetSectionId?: string;
  presetName?: string;
}) {
  const [state, action, pending] = useActionState(saveRegistrationAction, initial);
  const learnerId = detail?.learnerId ?? presetLearnerId ?? "";
  const sectionId = detail?.sectionId ?? presetSectionId ?? choices.classes[0]?.id ?? "";
  const displayName = detail?.displayName ?? presetName ?? "";

  return (
    <FormCard action={action}>
      <h2 className="text-xl font-semibold">{detail ? "Edit registration" : "New registration"}</h2>
      <p className="text-base leading-6 text-zinc-700">
        Only the student name and class are required. If this child already exists on the Classes page, choose them so a second student is not created.
      </p>
      {state.error ? <Alert result variant="error" title="Not saved">{state.error}</Alert> : null}
      {detail ? <input type="hidden" name="registrationId" value={detail.id} /> : null}
      <FormFields>
        <h3 className="text-lg font-semibold">Student</h3>
        <label className={labelClass}>
          Existing student
          <select className={inputClass} name="learnerId" defaultValue={learnerId}>
            <option value="">New student, or match by name in the class</option>
            {choices.students.map((student) => (
              <option key={student.learnerId} value={student.learnerId}>
                {student.displayName} · {student.className}
              </option>
            ))}
          </select>
        </label>
        <TextField name="displayName" label="Student name" defaultValue={displayName} required />
        <label className={labelClass}>
          Class
          <select className={inputClass} name="sectionId" required defaultValue={sectionId}>
            {choices.classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.centreName} · {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Gender
          <select className={inputClass} name="gender" defaultValue={detail?.gender ?? ""}>
            <option value="">Not recorded</option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="NONBINARY">Nonbinary</option>
            <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
          </select>
        </label>
        <TextField name="dateOfBirth" label="Date of birth" type="date" defaultValue={detail?.dateOfBirth} />
        {detail?.ageYears !== null && detail?.ageYears !== undefined ? (
          <p className="text-base">Age: {detail.ageYears}</p>
        ) : (
          <p className="text-base">Age is calculated from the date of birth.</p>
        )}
        <TextField name="placeOfBirth" label="Place of birth" defaultValue={detail?.placeOfBirth} />
        <TextField name="nationality" label="Nationality" defaultValue={detail?.nationality} />
        <TextField name="spokenDialect" label="Spoken dialect" defaultValue={detail?.spokenDialect} />
        <TextField name="siblingCount" label="Number of siblings" defaultValue={detail?.siblingCount} />

        <h3 className="text-lg font-semibold">Family</h3>
        <label className={labelClass}>
          Existing family
          <select className={inputClass} name="familyId" defaultValue={detail?.familyId ?? ""}>
            <option value="">New family record</option>
            {choices.families.map((family) => (
              <option key={family.id} value={family.id}>
                {family.label}
              </option>
            ))}
          </select>
        </label>
        <TextField name="fatherName" label="Father's name" defaultValue={detail?.fatherName} />
        <TextField name="fatherAge" label="Father's age" defaultValue={detail?.fatherAge} />
        <TextField name="fatherNationality" label="Father's nationality" defaultValue={detail?.fatherNationality} />
        <TextField name="fatherTribe" label="Father's tribe" defaultValue={detail?.fatherTribe} />
        <TextField name="fatherPhone" label="Father's phone" defaultValue={detail?.fatherPhone} />
        <TextField name="fatherEmail" label="Father's email" type="email" defaultValue={detail?.fatherEmail} />
        <TextField name="motherName" label="Mother's name" defaultValue={detail?.motherName} />
        <TextField name="motherAge" label="Mother's age" defaultValue={detail?.motherAge} />
        <TextField name="motherNationality" label="Mother's nationality" defaultValue={detail?.motherNationality} />
        <TextField name="motherTribe" label="Mother's tribe" defaultValue={detail?.motherTribe} />
        <TextField name="motherPhone" label="Mother's phone" defaultValue={detail?.motherPhone} />
        <TextField name="motherEmail" label="Mother's email" type="email" defaultValue={detail?.motherEmail} />
        <TextField name="homeAddress" label="Home address" defaultValue={detail?.homeAddress} />

        <h3 className="text-lg font-semibold">Schooling</h3>
        <TextField name="myanmarLevel" label="Level in Myanmar" defaultValue={detail?.myanmarLevel} />
        <TextField name="arrivedInMalaysiaOn" label="Arrival in Malaysia" type="date" defaultValue={detail?.arrivedInMalaysiaOn} />
        <TextField name="previousStudyPlace" label="Previous study in Malaysia" defaultValue={detail?.previousStudyPlace} />
        <TextField name="previousStudyDuration" label="How long" defaultValue={detail?.previousStudyDuration} />

        <h3 className="text-lg font-semibold">Restricted numbers</h3>
        <p className="text-base leading-6 text-zinc-700">These stay hidden until you click Show. Leave a box empty if MRLC does not need it.</p>
        <HiddenIdField name="unhcrNumber" label="UNHCR number" defaultValue={detail?.unhcrNumber ?? ""} />
        <HiddenIdField name="passportNumber" label="Passport number" defaultValue={detail?.passportNumber ?? ""} />
        <HiddenIdField name="communityCardNumber" label="Community card number" defaultValue={detail?.communityCardNumber ?? ""} />
      </FormFields>
      <FormActions>
        <button className={buttonClass} type="submit" disabled={pending}>
          Save registration
        </button>
      </FormActions>
    </FormCard>
  );
}
