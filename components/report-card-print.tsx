import { PrintButton } from "@/components/print-button";
import type { ReportCardPrint } from "@/lib/data/report-cards";
import { letterForMark } from "@/lib/report-card-grades";

function line(label: string, value: string) {
  return (
    <p className="border-b border-zinc-400 py-1 text-base">
      <span className="font-medium">{label}: </span>
      {value}
    </p>
  );
}

function shown(value: number | null): string {
  return value === null ? "" : String(value);
}

function SignBlock({ role }: { role: string }) {
  return (
    <div className="mt-4 flex flex-col gap-2">
      <p className="font-medium">{role}</p>
      <p>Name: ______________________________</p>
      <p>Signature: _________________________</p>
      <p>Date: ______________________________</p>
    </div>
  );
}

export function ReportCardPrintView({ card }: { card: ReportCardPrint }) {
  return (
    <div className="flex flex-col gap-8 bg-white text-zinc-950">
      <div className="print:hidden">
        <PrintButton />
      </div>

      <section className="flex min-h-[240mm] flex-col gap-4 break-after-page">
        <h1 className="text-center text-3xl font-semibold">Report card</h1>
        <p className="text-center text-lg">{card.academicYear}</p>
        {/* Photo box stays empty. This copy does not store student photos. */}
        <div className="mx-auto flex h-40 w-32 items-center justify-center border border-zinc-800 text-sm">Photo</div>
        {line("Name", card.displayName)}
        {line("Learning centre", card.centreName)}
        {line("Date of birth", card.dateOfBirth)}
        {line("UN ID number", card.unhcrNumber)}
        <div>
          <p className="font-medium">Class for each year</p>
          {card.classYears.length === 0 ? (
            <p className="border-b border-zinc-400 py-1">{card.className}</p>
          ) : (
            card.classYears.map((row) => (
              <p key={`${row.year}-${row.className}`} className="border-b border-zinc-400 py-1">
                {row.year}: {row.className}
              </p>
            ))
          )}
        </div>
      </section>

      <section className="flex min-h-[240mm] flex-col gap-2 break-after-page">
        <h2 className="text-2xl font-semibold">Student information</h2>
        {line("Name", card.displayName)}
        {line("Gender", card.gender)}
        {line("Nationality", card.nationality)}
        {line("Place of birth", card.placeOfBirth)}
        {line("Address", card.homeAddress)}
        {line("Number of siblings", card.siblingCount)}
        <h3 className="mt-4 text-xl font-semibold">Father</h3>
        {line("Name", card.fatherName)}
        {line("Nationality", card.fatherNationality)}
        {line("UN ID", card.fatherUnhcr)}
        {line("Phone", card.fatherPhone)}
        {line("Email", card.fatherEmail)}
        <h3 className="mt-4 text-xl font-semibold">Mother</h3>
        {line("Name", card.motherName)}
        {line("Nationality", card.motherNationality)}
        {line("UN ID", card.motherUnhcr)}
        {line("Phone", card.motherPhone)}
        {line("Email", card.motherEmail)}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold">
          Marks for {card.academicYear} · {card.className}
        </h2>
        <table className="w-full border-collapse text-left text-base">
          <thead>
            <tr>
              <th className="border border-zinc-800 p-2">Subject</th>
              <th className="border border-zinc-800 p-2">Term 1</th>
              <th className="border border-zinc-800 p-2">Grade</th>
              <th className="border border-zinc-800 p-2">Term 2</th>
              <th className="border border-zinc-800 p-2">Grade</th>
            </tr>
          </thead>
          <tbody>
            {card.subjects.map((subject) => (
              <tr key={subject.offeringId}>
                <td className="border border-zinc-800 p-2">{subject.title}</td>
                <td className="border border-zinc-800 p-2">{shown(subject.term1Mark)}</td>
                <td className="border border-zinc-800 p-2">
                  {subject.term1Mark === null ? "" : letterForMark(subject.term1Mark)}
                </td>
                <td className="border border-zinc-800 p-2">{shown(subject.term2Mark)}</td>
                <td className="border border-zinc-800 p-2">
                  {subject.term2Mark === null ? "" : letterForMark(subject.term2Mark)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Term 1: total {shown(card.term1.total)}, percentage {card.term1.percentage === null ? "" : `${card.term1.percentage}%`},
          overall grade {card.term1.grade ?? ""}, position {shown(card.term1Position)}
        </p>
        <p>
          Term 2: total {shown(card.term2.total)}, percentage {card.term2.percentage === null ? "" : `${card.term2.percentage}%`},
          overall grade {card.term2.grade ?? ""}, position {shown(card.term2Position)}
        </p>
        {line("Term 1 attendance", card.term1Attendance)}
        {line("Term 2 attendance", card.term2Attendance)}
        {line("Term 1 attitude", card.term1Attitude)}
        {line("Term 2 attitude", card.term2Attitude)}
        {line("Term 1 comments", card.term1Comments)}
        {line("Term 2 comments", card.term2Comments)}
        {line("Extracurricular activities", card.extracurricular)}
        <div className="mt-4 min-h-24 border border-zinc-800 p-2">
          <p className="font-medium">Parents&apos; comments</p>
        </div>
        <SignBlock role="Class teacher" />
        <SignBlock role="Parent" />
        <SignBlock role="Head teacher" />
      </section>
    </div>
  );
}
