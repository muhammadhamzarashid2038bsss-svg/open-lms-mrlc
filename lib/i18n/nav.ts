import type { RoleName } from "@/lib/auth/permissions";
import type { MessageKey } from "./messages-en";

const NAV: Record<RoleName, Record<string, MessageKey>> = {
  STUDENT: {
    home: "nav.student.home",
    sections: "nav.student.sections",
    homework: "nav.student.homework",
    device: "nav.student.device",
  },
  TEACHER: {
    home: "nav.teacher.home",
    sections: "nav.teacher.sections",
    attendance: "nav.teacher.attendance",
    spreadsheet: "nav.teacher.spreadsheet",
    materials: "nav.teacher.materials",
    records: "nav.teacher.records",
    conflicts: "nav.teacher.conflicts",
    accounts: "nav.teacher.accounts",
    device: "nav.teacher.device",
  },
  CENTER_DIRECTOR: {
    home: "nav.director.home",
    classes: "nav.director.classes",
    registration: "nav.director.registration",
    "report-cards": "nav.director.reportCards",
    sections: "nav.director.sections",
    offerings: "nav.director.offerings",
    accounts: "nav.director.accounts",
    "check-ins": "nav.director.check-ins",
    performance: "nav.director.performance",
    notes: "nav.director.notes",
    audit: "nav.director.audit",
    spreadsheet: "nav.director.spreadsheet",
    "skill-tags": "nav.director.skill-tags",
    courses: "nav.director.courses",
    device: "nav.director.device",
  },
  ADMIN: {
    home: "nav.admin.home",
    accounts: "nav.admin.accounts",
    classes: "nav.admin.classes",
    registration: "nav.admin.registration",
    "report-cards": "nav.admin.reportCards",
    groups: "nav.admin.groups",
    courses: "nav.admin.courses",
    offerings: "nav.admin.offerings",
    audit: "nav.admin.audit",
    export: "nav.admin.export",
    device: "nav.admin.device",
  },
  PARENT: {
    home: "nav.parent.home",
    children: "nav.parent.children",
    device: "nav.parent.device",
  },
};

const MENU: Record<RoleName, MessageKey | null> = {
  STUDENT: null,
  TEACHER: "nav.teacher.menu",
  CENTER_DIRECTOR: "nav.director.menu",
  ADMIN: "nav.admin.menu",
  PARENT: null,
};

const ROLE: Record<RoleName, MessageKey> = {
  STUDENT: "role.STUDENT",
  TEACHER: "role.TEACHER",
  CENTER_DIRECTOR: "role.CENTER_DIRECTOR",
  ADMIN: "role.ADMIN",
  PARENT: "role.PARENT",
};

export function navMessageKey(role: RoleName, id: string): MessageKey | null {
  return NAV[role][id] ?? null;
}

export function menuMessageKey(role: RoleName): MessageKey | null {
  return MENU[role];
}

export function roleMessageKey(role: RoleName): MessageKey {
  return ROLE[role];
}