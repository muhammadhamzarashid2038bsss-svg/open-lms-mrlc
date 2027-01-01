// Role navigation uses routes that already exist. MRLC daily attendance lives
// at /daily-attendance. Legacy subject attendance, gradebook, and handoff
// screens stay in the codebase but are not linked here.

import type { RoleName } from "@/lib/auth/permissions";

export type NavDestination = {
  id: string;
  label: string;
  href: string;
  /** always: phone and desktop. wide: desktop bar, and the More menu on a phone. menu: More/Reports only. */
  placement: "always" | "wide" | "menu";
};

export type RoleNavigation = {
  menuLabel: string | null;
  items: NavDestination[];
};

const LEARNER: NavDestination[] = [
  { id: "home", label: "Home", href: "/student", placement: "always" },
  { id: "sections", label: "My classes", href: "/student#sections", placement: "always" },
  { id: "homework", label: "Homework", href: "/student/homework", placement: "always" },
  { id: "device", label: "Device & offline", href: "/device", placement: "menu" },
];

const TEACHER: NavDestination[] = [
  { id: "home", label: "Home", href: "/teacher", placement: "always" },
  { id: "sections", label: "My classes", href: "/teacher/sections", placement: "always" },
  { id: "attendance", label: "Attendance", href: "/daily-attendance", placement: "always" },
  { id: "report-cards", label: "Report cards", href: "/report-cards", placement: "always" },
  { id: "accounts", label: "Account management", href: "/account-management", placement: "menu" },
  { id: "registration", label: "Student registration", href: "/registration", placement: "menu" },
  { id: "spreadsheet", label: "Spreadsheet tools", href: "/spreadsheet", placement: "menu" },
  { id: "materials", label: "Materials", href: "/courses", placement: "wide" },
  { id: "records", label: "Save a grade or note", href: "/teacher/records", placement: "menu" },
  { id: "conflicts", label: "Conflicts", href: "/teacher/conflicts", placement: "menu" },
];

const DIRECTOR: NavDestination[] = [
  { id: "home", label: "Home", href: "/director", placement: "always" },
  { id: "classes", label: "Classes", href: "/classes", placement: "always" },
  { id: "registration", label: "Registration", href: "/registration", placement: "always" },
  { id: "report-cards", label: "Report cards", href: "/report-cards", placement: "always" },
  { id: "accounts", label: "Account management", href: "/account-management", placement: "always" },
  { id: "check-ins", label: "Check-ins", href: "/director/check-ins", placement: "always" },
  { id: "performance", label: "Center performance", href: "/director/performance", placement: "menu" },
  { id: "notes", label: "Progress notes", href: "/director/notes", placement: "menu" },
  { id: "audit", label: "Audit log", href: "/audit", placement: "menu" },
  { id: "spreadsheet", label: "Spreadsheet tools", href: "/spreadsheet", placement: "menu" },
  { id: "skill-tags", label: "Skill tags", href: "/director/skill-tags", placement: "menu" },
  { id: "sections", label: "Student groups", href: "/sections", placement: "menu" },
  { id: "offerings", label: "Subject assignments", href: "/offerings", placement: "menu" },
  { id: "courses", label: "Subjects", href: "/courses", placement: "menu" },
];

const ADMIN: NavDestination[] = [
  { id: "home", label: "Home", href: "/admin", placement: "always" },
  { id: "accounts", label: "Account management", href: "/account-management", placement: "always" },
  { id: "classes", label: "Classes", href: "/classes", placement: "always" },
  { id: "registration", label: "Registration", href: "/registration", placement: "always" },
  { id: "report-cards", label: "Report cards", href: "/report-cards", placement: "always" },
  { id: "audit", label: "Audit", href: "/audit", placement: "always" },
  { id: "export", label: "Export", href: "/export", placement: "always" },
  { id: "groups", label: "Student groups", href: "/sections", placement: "menu" },
  { id: "courses", label: "Subjects", href: "/courses", placement: "menu" },
  { id: "offerings", label: "Subject assignments", href: "/offerings", placement: "menu" },
  { id: "device", label: "Device & offline", href: "/device", placement: "menu" },
];

// Parents do not use this sidebar. Their pages have a family header, the
// child list, and a link back. An empty list keeps a parent out of staff links
// if this shell is ever opened by mistake.
const PARENT: NavDestination[] = [];

const MENUS: Record<RoleName, string | null> = {
  STUDENT: null,
  TEACHER: "More",
  CENTER_DIRECTOR: "Reports",
  ADMIN: "More",
  PARENT: null,
};

const ALLOWED_PATHS: Record<RoleName, readonly string[]> = {
  STUDENT: ["/student", "/student/homework", "/device"],
  TEACHER: [
    "/teacher",
    "/teacher/sections",
    "/daily-attendance",
    "/report-cards",
    "/account-management",
    "/registration",
    "/spreadsheet",
    "/teacher/records",
    "/teacher/conflicts",
    "/courses",
    "/device",
  ],
  CENTER_DIRECTOR: [
    "/director",
    "/director/check-ins",
    "/director/performance",
    "/director/notes",
    "/director/skill-tags",
    "/courses",
    "/classes",
    "/registration",
    "/report-cards",
    "/sections",
    "/offerings",
    "/account-management",
    "/audit",
    "/spreadsheet",
    "/device",
  ],
  ADMIN: [
    "/admin",
    "/audit",
    "/export",
    "/courses",
    "/classes",
    "/registration",
    "/report-cards",
    "/sections",
    "/offerings",
    "/account-management",
    "/device",
  ],
  PARENT: ["/parent", "/device"],
};

export function roleLabel(role: RoleName): string {
  switch (role) {
    case "STUDENT":
      return "Student";
    case "TEACHER":
      return "Teacher";
    case "CENTER_DIRECTOR":
      return "Centre director";
    case "ADMIN":
      return "Administrator";
    case "PARENT":
      return "Parent";
  }
}

export type NavigationVisibility = {
  /** When false, teachers do not see Account management in the shell menu. */
  accountManagement: boolean;
  /** When false, teachers do not see Report cards in the shell menu. */
  reportCards: boolean;
};

export function navigationFor(role: RoleName): RoleNavigation {
  const items =
    role === "STUDENT"
      ? LEARNER
      : role === "TEACHER"
        ? TEACHER
        : role === "CENTER_DIRECTOR"
          ? DIRECTOR
          : role === "PARENT"
            ? PARENT
            : ADMIN;
  return { menuLabel: MENUS[role], items };
}

/// Applies role-specific visibility rules without changing the canonical menu list
/// used in tests that document every route a role may open directly.
export function navigationItemsFor(role: RoleName, visibility: NavigationVisibility): NavDestination[] {
  let items = navigationFor(role).items;
  if (role !== "TEACHER") return items;
  if (!visibility.accountManagement) {
    items = items.filter((item) => item.id !== "accounts" && item.id !== "registration");
  }
  if (!visibility.reportCards) {
    items = items.filter((item) => item.id !== "report-cards");
  }
  return items;
}

export function hrefPath(href: string): string {
  const path = href.split("#")[0] ?? href;
  return path.length === 0 ? "/" : path;
}

export function navigationHrefs(role: RoleName): string[] {
  return navigationFor(role).items.map((item) => item.href);
}

export function navigationUsesOnlyAllowedPaths(role: RoleName): boolean {
  const allowed = new Set(ALLOWED_PATHS[role]);
  return navigationHrefs(role).every((href) => allowed.has(hrefPath(href)));
}

export function visibleHref(href: string, pathname: string): string {
  const path = hrefPath(href);
  const mark = href.includes("#") ? href.slice(href.indexOf("#")) : "";
  const here = normPath(pathname);
  if (here === path && mark) return mark;
  if (here === path) return path;
  return href;
}

export function linkKind(href: string, pathname: string): "hash" | "same" | "route" {
  const path = hrefPath(href);
  const shown = visibleHref(href, pathname);
  if (shown.startsWith("#")) return "hash";
  if (shown === path && normPath(pathname) === path) return "same";
  return "route";
}

function normPath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname;
}

function normHash(hash: string): string {
  if (!hash || hash === "#") return "";
  return hash.startsWith("#") ? hash : `#${hash}`;
}

function isTimetable(path: string): boolean {
  return /^\/sections\/[^/]+\/timetable$/.test(path);
}

function isAttendance(path: string): boolean {
  return /^\/sections\/[^/]+\/sessions\/[^/]+\/attendance$/.test(path);
}

function currentLearner(path: string, hash: string): string {
  if (path === "/student/homework") return "homework";
  if (path.startsWith("/student/offerings/")) return "sections";
  if (path === "/student" && hash === "#sections") return "sections";
  if (path === "/device") return "device";
  if (path === "/student") return "home";
  return "home";
}

function currentTeacher(path: string, _hash: string): string {
  if (path === "/courses" || path.startsWith("/courses/")) return "materials";
  if (path === "/spreadsheet" || path.startsWith("/spreadsheet/")) return "spreadsheet";
  if (path === "/daily-attendance" || path.startsWith("/daily-attendance/")) return "attendance";
  if (path === "/report-cards" || path.startsWith("/report-cards/")) return "report-cards";
  if (path === "/teacher/sections") return "sections";
  if (path.startsWith("/teacher/offerings/")) return "sections";
  if (path.startsWith("/teacher/sections/") && path.includes("/performance")) return "sections";
  if (isTimetable(path) || isAttendance(path)) return "home";
  if (path === "/teacher/records") return "records";
  if (path === "/teacher/conflicts" || path.startsWith("/teacher/conflicts/")) return "conflicts";
  if (path === "/account-management") return "accounts";
  if (path === "/registration" || path.startsWith("/registration/")) return "registration";
  if (path === "/device") return "device";
  if (path === "/teacher") return "home";
  return "home";
}

function currentDirector(path: string, _hash: string): string {
  if (path === "/director/check-ins") return "check-ins";
  if (path === "/director/performance" || /^\/director\/sections\/[^/]+\/performance/.test(path)) return "performance";
  if (path === "/director/notes" || path.startsWith("/director/notes/")) return "notes";
  if (path === "/audit") return "audit";
  if (path === "/spreadsheet" || path.startsWith("/spreadsheet/")) return "spreadsheet";
  if (path === "/director/skill-tags") return "skill-tags";
  if (path === "/courses" || path.startsWith("/courses/")) return "courses";
  if (path === "/classes" || path.startsWith("/classes/")) return "classes";
  if (path === "/registration" || path.startsWith("/registration/")) return "registration";
  if (path === "/report-cards" || path.startsWith("/report-cards/")) return "report-cards";
  if (path === "/sections" || path.startsWith("/sections/")) return "sections";
  if (path === "/offerings" || path.startsWith("/offerings/")) return "offerings";
  if (path === "/account-management") return "accounts";
  if (path === "/device") return "device";
  if (isTimetable(path) || isAttendance(path)) return "sections";
  if (path === "/director") return "home";
  return "home";
}

function currentAdmin(path: string, hash: string): string {
  if (path === "/audit") return "audit";
  if (path === "/export") return "export";
  if (path === "/courses" || path.startsWith("/courses/")) return "courses";
  if (path === "/classes" || path.startsWith("/classes/")) return "classes";
  if (path === "/registration" || path.startsWith("/registration/")) return "registration";
  if (path === "/report-cards" || path.startsWith("/report-cards/")) return "report-cards";
  if (path === "/sections" || path.startsWith("/sections/")) return "groups";
  if (path === "/offerings" || path.startsWith("/offerings/")) return "offerings";
  if (path === "/account-management") return "accounts";
  if (path === "/device") return "device";
  if (path === "/admin") return "home";
  return "home";
}

export function currentDestinationId(role: RoleName, pathname: string, hash: string): string {
  const path = normPath(pathname);
  const mark = normHash(hash);
  switch (role) {
    case "STUDENT":
      return currentLearner(path, mark);
    case "TEACHER":
      return currentTeacher(path, mark);
    case "CENTER_DIRECTOR":
      return currentDirector(path, mark);
    case "ADMIN":
      return currentAdmin(path, mark);
    case "PARENT":
      return currentParent(path, mark);
  }
}

function currentParent(path: string, hash: string): string {
  if (path.startsWith("/parent/children")) return "children";
  if (path === "/parent" && hash === "#children") return "children";
  if (path === "/device") return "device";
  return "home";
}