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
  it("prints the two-page booklet with the student record, blank parent IDs, and empty photo box", () => {
    act(() => {
      root.render(<ReportCardPrintView card={card} /> as ReactNode);
    });
    const text = container.textContent ?? "";
    expect(container.querySelectorAll(".sheet")).toHaveLength(2);
    expect(text).toContain("Photo");
    expect(text).toContain("Student Ada");
    expect(text).toContain("Demo Learning Center");
    expect(text).toContain("UNHCR-DEMO-ADA");
    expect(text).toContain("Student information");
    expect(text).toContain("Father Example");
    expect(text).toContain("Choir");
    expect(text).toContain("Reads well");
    expect(text).toContain("Parents’ comments");
    expect(text).toContain("Teacher’s name and signature");
    expect(text).toContain("Parent’s name and signature");
    expect(text).toContain("Head teacher, first term");
    expect(text).toContain("Head teacher, second term");
    expect(text).toContain("70");
    expect(text).toContain("B");
    const logo = container.querySelector("img");
    const fallback = container.querySelector(".logo-fallback");
    expect(Boolean(logo) || Boolean(fallback)).toBe(true);
    if (logo) expect(logo.getAttribute("src")).toBe("/mrlc-logo.png");
    if (fallback) expect(fallback.textContent).toBe("MRLC");
  });

  it("leaves the student UN ID line blank when the record has no number", () => {
    act(() => {
      root.render(<ReportCardPrintView card={{ ...card, unhcrNumber: "" }} /> as ReactNode);
    });
    const labels = Array.from(container.querySelectorAll("dt")).map((node) => node.textContent);
    const values = Array.from(container.querySelectorAll("dd")).map((node) => node.textContent);
    const idIndex = labels.lastIndexOf("UN ID no.");
    expect(idIndex).toBeGreaterThan(-1);
    expect(values[idIndex]).toBe("");
    expect(container.textContent).not.toContain("UNHCR-DEMO-ADA");
  });
});
