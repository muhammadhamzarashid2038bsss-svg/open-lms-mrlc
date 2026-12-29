import { existsSync } from "node:fs";
import path from "node:path";
import { Fragment } from "react";
import { PrintButton } from "@/components/print-button";
import type { ReportCardPrint } from "@/lib/data/report-cards";
import { letterForMark } from "@/lib/report-card-grades";
import "./report-card-print.css";

function shown(value: number | null): string {
  return value === null ? "" : String(value);
}

function grade(mark: number | null): string {
  return mark === null ? "" : letterForMark(mark);
}

function classHistory(card: ReportCardPrint): string {
  if (card.classYears.length === 0) return card.className;
  return card.classYears.map((row) => `${row.year} ${row.className}`).join("; ");
}

function logoPresent(): boolean {
  // The real MRLC mark lives in public/. If that file is missing, the cover
  // still prints a plain MRLC circle so the booklet is not left blank.
  return existsSync(path.join(process.cwd(), "public", "mrlc-logo.png"));
}

function InfoRows({ rows }: { rows: Array<[string, string]> }) {
  return (
    <dl>
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

export function ReportCardPrintView({ card }: { card: ReportCardPrint }) {
  const hasLogo = logoPresent();
  return (
    <div>
      <div className="mrlc-booklet-toolbar print:hidden">
        <PrintButton />
      </div>
      <div className="mrlc-booklet">
        {/* Sheet 1, outside of the folded booklet: student details | front cover */}
        <section className="sheet">
          <div className="page">
            <div className="eyebrow">Learner profile</div>
            <h2 className="page-title">Student information</h2>
            <InfoRows
              rows={[
                ["Name", card.displayName],
                ["Gender", card.gender],
                ["Nationality", card.nationality],
                ["Place of birth", card.placeOfBirth],
                ["Address", card.homeAddress],
                ["Father’s name", card.fatherName],
                ["Father’s nationality", card.fatherNationality],
                ["Father’s UN ID no.", card.fatherUnhcr],
                ["Father’s contact", card.fatherPhone],
                ["Father’s email", card.fatherEmail],
                ["Mother’s name", card.motherName],
                ["Mother’s nationality", card.motherNationality],
                ["Mother’s UN ID no.", card.motherUnhcr],
                ["Mother’s contact", card.motherPhone],
                ["Mother’s email", card.motherEmail],
                ["No. of siblings", card.siblingCount],
              ]}
            />
            <div className="page-footer">
              <span>Myanmar Refugee Learning Center</span>
              <span>Student details</span>
            </div>
          </div>
          <div className="page cover">
            <div className="cover-corner" aria-hidden="true" />
            <p className="cover-kicker">Learning • Growth • Achievement</p>
            <div className="logo">
              {hasLogo ? (
                // A plain img keeps the printed logo exact. next/image would
                // resize it and can drop the gold frame on paper.
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/mrlc-logo.png" alt="MRLC logo" />
              ) : (
                <div className="logo-fallback">MRLC</div>
              )}
            </div>
            <p className="centre">{card.centreName}</p>
            <div className="cover-rule" aria-hidden="true" />
            <h1>
              Student
              <br />
              report card
            </h1>
            {/* Photo box stays empty. This copy does not store student photos. */}
            <div className="photo">Photo</div>
            <div className="card">
              <InfoRows
                rows={[
                  ["Name", card.displayName],
                  ["Date of birth", card.dateOfBirth],
                  ["Year", String(card.academicYear)],
                  ["Class", classHistory(card)],
                  ["UN ID no.", card.unhcrNumber],
                ]}
              />
            </div>
            <div className="page-footer">
              <span>MRLC • Student report card</span>
              <span>{card.academicYear}</span>
            </div>
          </div>
        </section>

        {/* Sheet 2, inside: marks | comments */}
        <section className="sheet">
          <div className="page results-page">
            <div className="eyebrow">Academic progress</div>
            <div className="results-heading">
              <h2 className="page-title">
                {card.className}, {card.academicYear}
              </h2>
              <span className="year-chip">ANNUAL RECORD</span>
            </div>
            <table className="results-table">
              <thead>
                <tr>
                  <th rowSpan={2}>Subject</th>
                  <th colSpan={2} className="term-one">
                    First term
                  </th>
                  <th colSpan={2} className="term-two">
                    Second term
                  </th>
                </tr>
                <tr>
                  <th>Marks</th>
                  <th>Grade</th>
                  <th>Marks</th>
                  <th>Grade</th>
                </tr>
              </thead>
              <tbody>
                {card.subjects.map((subject) => (
                  <tr key={subject.offeringId}>
                    <td>{subject.title}</td>
                    <td>{shown(subject.term1Mark)}</td>
                    <td>{grade(subject.term1Mark)}</td>
                    <td>{shown(subject.term2Mark)}</td>
                    <td>{grade(subject.term2Mark)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total marks</td>
                  <td colSpan={2}>{shown(card.term1.total)}</td>
                  <td colSpan={2}>{shown(card.term2.total)}</td>
                </tr>
                <tr>
                  <td>Percentage</td>
                  <td colSpan={2}>{card.term1.percentage === null ? "" : `${card.term1.percentage}%`}</td>
                  <td colSpan={2}>{card.term2.percentage === null ? "" : `${card.term2.percentage}%`}</td>
                </tr>
                <tr>
                  <td>Overall grade</td>
                  <td colSpan={2}>{card.term1.grade ?? ""}</td>
                  <td colSpan={2}>{card.term2.grade ?? ""}</td>
                </tr>
                <tr>
                  <td>Position in class</td>
                  <td colSpan={2}>{shown(card.term1Position)}</td>
                  <td colSpan={2}>{shown(card.term2Position)}</td>
                </tr>
                <tr>
                  <td>Attendance</td>
                  <td colSpan={2}>{card.term1Attendance}</td>
                  <td colSpan={2}>{card.term2Attendance}</td>
                </tr>
                <tr>
                  <td>Attitude</td>
                  <td colSpan={2}>{card.term1Attitude}</td>
                  <td colSpan={2}>{card.term2Attitude}</td>
                </tr>
              </tfoot>
            </table>
            <div className="page-footer">
              <span>MRLC • Student report card</span>
              <span>Academic results</span>
            </div>
          </div>
          <div className="page comment-page">
            <div className="eyebrow">Reflection & recognition</div>
            <h2 className="page-title">Comments</h2>
            <h3>Extracurricular activities</h3>
            <div className="comment-panel compact coral">
              <p className="comment-text">{card.extracurricular}</p>
            </div>
            <h3>Teacher, first term</h3>
            <div className="comment-panel orange">
              <p className="comment-text">{card.term1Comments}</p>
              <div className="sign">
                <span>Teacher’s name and signature</span>
                <span>Date</span>
              </div>
            </div>
            <h3>Teacher, second term</h3>
            <div className="comment-panel">
              <p className="comment-text">{card.term2Comments}</p>
              <div className="sign">
                <span>Teacher’s name and signature</span>
                <span>Date</span>
              </div>
            </div>
            <h3>Parents’ comments</h3>
            <div className="comment-panel gold">
              <div className="sign">
                <span>Parent’s name and signature</span>
                <span>Date</span>
              </div>
            </div>
            <div className="head-sign">
              <span>Head teacher, first term</span>
              <span>Head teacher, second term</span>
            </div>
            <div className="page-footer">
              <span>Myanmar Refugee Learning Center</span>
              <span>Comments & sign-off</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
