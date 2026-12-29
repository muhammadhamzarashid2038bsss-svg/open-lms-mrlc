"use client";

import { useActionState } from "react";
import { saveReportCardAction, type FormState } from "@/app/actions/report-cards";
import type { ReportCardEditor } from "@/lib/data/report-cards";
import { letterForMark, PASS_MARK } from "@/lib/report-card-grades";
import { Alert } from "@/src/components/ui/alert";
import { FormCard } from "@/src/components/ui/card";
import { buttonClass, inputClass, labelClass } from "./ui";

const initial: FormState = {};

function shown(value: number | null): string {
  return value === null ? "" : String(value);
}

function TermSummary({
  label,
  total,
  percentage,
  grade,
  position,
}: {
  label: string;
  total: number | null;
  percentage: number | null;
  grade: string | null;
  position: number | null;
}) {
  return (
    <p className="text-base">
      {label}: total {shown(total) || "—"}, percentage {percentage === null ? "—" : `${percentage}%`}, overall grade{" "}
      {grade ?? "—"}, position {position === null ? "—" : position}
    </p>
  );
}

export function ReportCardForm({ card }: { card: ReportCardEditor }) {
  const [state, action, pending] = useActionState(saveReportCardAction, initial);
  return (
    <FormCard action={action}>
      <input type="hidden" name="sectionId" value={card.sectionId} />
      <input type="hidden" name="learnerId" value={card.learnerId} />
      {state.error ? (
        <Alert result variant="error" title="Not saved">
          {state.error}
        </Alert>
      ) : null}
      <p className="text-base">
        Marks are out of 100. Pass mark is {PASS_MARK}. Grade letters are in one list marked to be confirmed. A blank
        mark stays blank and is not counted as zero.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-left text-base">
          <thead>
            <tr>
              <th className="border border-line p-2">Subject</th>
              <th className="border border-line p-2">Term 1</th>
              <th className="border border-line p-2">Grade</th>
              <th className="border border-line p-2">Term 2</th>
              <th className="border border-line p-2">Grade</th>
            </tr>
          </thead>
          <tbody>
            {card.subjects.map((subject) => (
              <tr key={subject.offeringId}>
                <td className="border border-line p-2">
                  {subject.title}
                  <input type="hidden" name="offeringId" value={subject.offeringId} />
                </td>
                <td className="border border-line p-2">
                  <input
                    className={inputClass}
                    name={`term1-${subject.offeringId}`}
                    inputMode="numeric"
                    defaultValue={shown(subject.term1Mark)}
                    disabled={!card.canEdit}
                  />
                </td>
                <td className="border border-line p-2">{subject.term1Mark === null ? "" : letterForMark(subject.term1Mark)}</td>
                <td className="border border-line p-2">
                  <input
                    className={inputClass}
                    name={`term2-${subject.offeringId}`}
                    inputMode="numeric"
                    defaultValue={shown(subject.term2Mark)}
                    disabled={!card.canEdit}
                  />
                </td>
                <td className="border border-line p-2">{subject.term2Mark === null ? "" : letterForMark(subject.term2Mark)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TermSummary
        label="Term 1"
        total={card.term1.total}
        percentage={card.term1.percentage}
        grade={card.term1.grade}
        position={card.term1Position}
      />
      <TermSummary
        label="Term 2"
        total={card.term2.total}
        percentage={card.term2.percentage}
        grade={card.term2.grade}
        position={card.term2Position}
      />
      <label className={labelClass}>
        Term 1 attendance
        <input className={inputClass} name="term1Attendance" defaultValue={card.term1Attendance} disabled={!card.canEdit} />
      </label>
      <label className={labelClass}>
        Term 2 attendance
        <input className={inputClass} name="term2Attendance" defaultValue={card.term2Attendance} disabled={!card.canEdit} />
      </label>
      <label className={labelClass}>
        Term 1 attitude
        <input className={inputClass} name="term1Attitude" defaultValue={card.term1Attitude} disabled={!card.canEdit} />
      </label>
      <label className={labelClass}>
        Term 2 attitude
        <input className={inputClass} name="term2Attitude" defaultValue={card.term2Attitude} disabled={!card.canEdit} />
      </label>
      <label className={labelClass}>
        Term 1 comments
        <textarea className={inputClass} name="term1Comments" rows={3} defaultValue={card.term1Comments} disabled={!card.canEdit} />
      </label>
      <label className={labelClass}>
        Term 2 comments
        <textarea className={inputClass} name="term2Comments" rows={3} defaultValue={card.term2Comments} disabled={!card.canEdit} />
      </label>
      <label className={labelClass}>
        Extracurricular activities
        <textarea className={inputClass} name="extracurricular" rows={3} defaultValue={card.extracurricular} disabled={!card.canEdit} />
      </label>
      {card.canEdit ? (
        <button className={buttonClass} type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save report card"}
        </button>
      ) : null}
    </FormCard>
  );
}
