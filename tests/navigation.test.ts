import { describe, expect, it } from "vitest";
import { ROLES, type RoleName } from "@/lib/auth/permissions";
import { pendingHomeworkCount } from "@/lib/device/homework-pending";
import {
  currentDestinationId,
  hrefPath,
  navigationFor,
  navigationHrefs,
  navigationItemsFor,
  linkKind,
  navigationUsesOnlyAllowedPaths,
  roleLabel,
  visibleHref,
} from "@/lib/navigation";

const FORBIDDEN: Record<RoleName, string[]> = {
  STUDENT: [
    "/courses",
    "/teacher",
    "/teacher/sections",
    "/teacher/attendance",
    "/teacher/gradebook",
    "/teacher/records",
    "/director",
    "/director/check-ins",
    "/admin",
    "/audit",
    "/export",
    "/handoff",
    "/spreadsheet",
    "/classes",
    "/registration",
    "/report-cards",
    "/account-management",
  ],
  TEACHER: [
    "/student",
    "/student/homework",
    "/director",
    "/director/check-ins",
    "/admin",
    "/audit",
    "/export",
    "/classes",
    "/handoff",
  ],
  CENTER_DIRECTOR: [
    "/student",
    "/student/homework",
    "/teacher/sections",
    "/teacher/attendance",
    "/teacher/gradebook",
    "/teacher/records",
    "/teacher/conflicts",
    "/admin",
    "/export",
    "/handoff",
  ],
  ADMIN: [
    "/student",
    "/student/homework",
    "/teacher",
    "/teacher/sections",
    "/teacher/attendance",
    "/teacher/gradebook",
    "/teacher/records",
    "/director",
    "/director/check-ins",
    "/handoff",
    "/spreadsheet",
  ],
  PARENT: [
    "/student",
    "/student/homework",
    "/teacher",
    "/teacher/sections",
    "/teacher/attendance",
    "/teacher/gradebook",
    "/teacher/records",
    "/director",
    "/director/check-ins",
    "/admin",
    "/audit",
    "/export",
    "/handoff",
    "/spreadsheet",
    "/registration",
    "/report-cards",
    "/account-management",
  ],
};

describe("role navigation", () => {
  it("names each role in plain language", () => {
    expect(roleLabel("STUDENT")).toBe("Student");
    expect(roleLabel("TEACHER")).toBe("Teacher");
    expect(roleLabel("CENTER_DIRECTOR")).toBe("Centre director");
    expect(roleLabel("ADMIN")).toBe("Administrator");
    expect(roleLabel("PARENT")).toBe("Parent");
  });

  it("shows the learner destinations", () => {
    expect(navigationFor("STUDENT").items.map((item) => [item.label, item.href])).toEqual([
      ["Home", "/student"],
      ["My classes", "/student#sections"],
      ["Homework", "/student/homework"],
      ["Device & offline", "/device"],
    ]);
    expect(navigationFor("STUDENT").menuLabel).toBeNull();
  });

  it("sends a teacher to subjects, daily attendance, and records without a gradebook link", () => {
    const labels = navigationFor("TEACHER").items.map((item) => item.label);
    expect(labels).toContain("Account management");
    expect(labels).not.toContain("Gradebook");
    const subjectOnly = navigationItemsFor("TEACHER", { accountManagement: false, reportCards: false }).map(
      (item) => item.label,
    );
    expect(subjectOnly).not.toContain("Account management");
    expect(subjectOnly).not.toContain("Report cards");
    expect(subjectOnly).toEqual([
      "Home",
      "My classes",
      "Attendance",
      "Spreadsheet tools",
      "Materials",
      "Save a grade or note",
      "Conflicts",
    ]);
    const classTeacherMenu = navigationItemsFor("TEACHER", { accountManagement: true, reportCards: true }).map(
      (item) => item.label,
    );
    expect(classTeacherMenu).toContain("Account management");
    expect(classTeacherMenu).toContain("Student registration");
    expect(classTeacherMenu).toContain("Report cards");
    const byLabel = Object.fromEntries(navigationFor("TEACHER").items.map((item) => [item.label, item.href]));
    expect(byLabel["My classes"]).toBe("/teacher/sections");
    expect(byLabel["Student registration"]).toBe("/registration");
    expect(byLabel.Attendance).toBe("/daily-attendance");
    expect(byLabel["Save a grade or note"]).toBe("/teacher/records");
    expect(new Set([byLabel.Home, byLabel["My classes"], byLabel.Attendance, byLabel["Report cards"]]).size).toBe(4);
    expect(byLabel.Materials).toBe("/courses");
    expect(navigationFor("TEACHER").menuLabel).toBe("More");
  });

  it("always shows account management to directors and admins in the shell menu", () => {
    const directorLabels = navigationItemsFor("CENTER_DIRECTOR", { accountManagement: false, reportCards: false }).map(
      (item) => item.id,
    );
    expect(directorLabels).toContain("accounts");
    expect(directorLabels).toContain("report-cards");
    const adminLabels = navigationItemsFor("ADMIN", { accountManagement: false, reportCards: false }).map(
      (item) => item.id,
    );
    expect(adminLabels).toContain("accounts");
    expect(adminLabels).toContain("report-cards");
  });

  it("keeps director reports and admin tools on existing pages", () => {
    expect(navigationFor("CENTER_DIRECTOR").menuLabel).toBe("Reports");
    expect(navigationFor("CENTER_DIRECTOR").items.map((item) => item.label)).toEqual([
      "Home",
      "Classes",
      "Registration",
      "Report cards",
      "Account management",
      "Check-ins",
      "Center performance",
      "Progress notes",
      "Audit log",
      "Spreadsheet tools",
      "Skill tags",
      "Student groups",
      "Subject assignments",
      "Subjects",
    ]);
    expect(navigationFor("ADMIN").items.map((item) => [item.label, item.href])).toEqual([
      ["Home", "/admin"],
      ["Account management", "/account-management"],
      ["Classes", "/classes"],
      ["Registration", "/registration"],
      ["Report cards", "/report-cards"],
      ["Audit", "/audit"],
      ["Export", "/export"],
      ["Student groups", "/sections"],
      ["Subjects", "/courses"],
      ["Subject assignments", "/offerings"],
      ["Device & offline", "/device"],
    ]);
    expect(navigationFor("ADMIN").menuLabel).toBe("More");
  });

  it("does not link a role to a page that role cannot open", () => {
    for (const role of ROLES) {
      expect(navigationUsesOnlyAllowedPaths(role)).toBe(true);
      const paths = navigationHrefs(role).map(hrefPath);
      for (const blocked of FORBIDDEN[role]) {
        expect(paths).not.toContain(blocked);
      }
    }
  });

  it("marks the current destination on an inner page", () => {
    expect(currentDestinationId("TEACHER", "/teacher/sections/section-1/gradebook", "")).toBe("home");
    expect(currentDestinationId("TEACHER", "/daily-attendance/class-1", "")).toBe("attendance");
    expect(currentDestinationId("TEACHER", "/sections/section-1/sessions/session-1/attendance", "")).toBe("home");
    expect(currentDestinationId("TEACHER", "/teacher/records", "")).toBe("records");
    expect(currentDestinationId("TEACHER", "/spreadsheet", "")).toBe("spreadsheet");
    expect(currentDestinationId("CENTER_DIRECTOR", "/spreadsheet/print/roster", "")).toBe("spreadsheet");
    expect(currentDestinationId("STUDENT", "/student/homework", "")).toBe("homework");
    expect(currentDestinationId("STUDENT", "/student", "#today")).toBe("home");
    expect(currentDestinationId("STUDENT", "/student/offerings/offering-1", "")).toBe("sections");
    expect(currentDestinationId("CENTER_DIRECTOR", "/director/check-ins", "")).toBe("check-ins");
    expect(currentDestinationId("ADMIN", "/export", "")).toBe("export");
    expect(currentDestinationId("ADMIN", "/audit", "")).toBe("audit");
    expect(currentDestinationId("PARENT", "/parent", "")).toBe("home");
    expect(currentDestinationId("PARENT", "/parent/children/link-1", "")).toBe("children");
    expect(currentDestinationId("PARENT", "/device", "")).toBe("device");
    expect(currentDestinationId("TEACHER", "/account-management", "")).toBe("accounts");
    expect(currentDestinationId("TEACHER", "/registration/registration-1", "")).toBe("registration");
  });

  it("matches the hash exactly and ignores a hash on another page", () => {
    expect(currentDestinationId("TEACHER", "/teacher/sections", "")).toBe("sections");
    expect(currentDestinationId("TEACHER", "/daily-attendance", "")).toBe("attendance");
    expect(currentDestinationId("TEACHER", "/teacher", "")).toBe("home");
    expect(currentDestinationId("STUDENT", "/student", "#sections")).toBe("sections");
    expect(currentDestinationId("CENTER_DIRECTOR", "/director", "")).toBe("home");
    expect(currentDestinationId("ADMIN", "/admin", "")).toBe("home");
  });

  it("uses a hash link only when that section is on the current page", () => {
    expect(visibleHref("/student#today", "/student")).toBe("#today");
    expect(visibleHref("/student#today", "/student/homework")).toBe("/student#today");
    expect(visibleHref("/daily-attendance", "/teacher")).toBe("/daily-attendance");
    expect(linkKind("/daily-attendance", "/teacher")).toBe("route");
    expect(linkKind("/daily-attendance", "/daily-attendance")).toBe("same");
    expect(linkKind("/student/homework", "/student")).toBe("route");
  });
});

describe("homework waiting count", () => {
  it("counts files that are still on the phone", () => {
    expect(pendingHomeworkCount([{ status: "queued" }, { status: "submitted" }, { status: "failed" }])).toBe(2);
    expect(pendingHomeworkCount([{ status: "submitted" }])).toBe(0);
  });
});