// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ReportCardPrintView } from "@/components/report-card-print";
import type { ReportCardPrint } from "@/lib/data/report-cards";

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

const card: ReportCardPrint = {
  sectionId: "class-1",
  className: "Report Class",
  centreName: "Demo Learning Center",
  learnerId: "student-1",
  displayName: "Student Ada",
  academicYear: 2026,
  canEdit: true,
  subjects: [{ offeringId: "eng", title: "English", term1Mark: 70, term2Mark: null }],
  term1Attendance: "40 days",
  term2Attendance: "",
  term1Attitude: "Good",
  term2Attitude: "",
  term1Comments: "Reads well",
  term2Comments: "",
  extracurricular: "Choir",
  term1: { complete: false, total: null, percentage: null, grade: null },
  term2: { complete: false, total: null, percentage: null, grade: null },
  term1Position: null,
  term2Position: null,
  dateOfBirth: "2015-03-12",
  unhcrNumber: "UNHCR-DEMO-ADA",
  classYears: [{ year: "2026", className: "Report Class" }],
  gender: "Female",
  nationality: "Example Nation",
  placeOfBirth: "Example Town",
  homeAddress: "Demo Street 1",
  siblingCount: "1",
  fatherName: "Father Example",
  fatherNationality: "Example Nation",
  fatherUnhcr: "",
  fatherPhone: "000",
  fatherEmail: "",
  motherName: "Mother Example",
  motherNationality: "",
  motherUnhcr: "",
  motherPhone: "",
  motherEmail: "",
};

describe("report card print", () => {
  it("prints cover, student information, marks, blank signatures, and an empty photo box", () => {
    act(() => {
      root.render(<ReportCardPrintView card={card} /> as ReactNode);
    });
    const text = container.textContent ?? "";
    expect(text).toContain("Photo");
    expect(text).toContain("Student Ada");
    expect(text).toContain("Demo Learning Center");
    expect(text).toContain("UNHCR-DEMO-ADA");
    expect(text).toContain("Student information");
    expect(text).toContain("Father Example");
    expect(text).toContain("Choir");
    expect(text).toContain("Parents' comments");
    expect(text).toContain("Class teacher");
    expect(text).toContain("Parent");
    expect(text).toContain("Head teacher");
    expect(text).toContain("Signature:");
    expect(container.querySelector("img")).toBeNull();
  });
});
