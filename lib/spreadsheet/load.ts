// Reads one subject the caller is already allowed to see, then builds the file.
// The select lists are the whitelist. Absence reasons, academic comments,
// phone numbers, age bands, and risk flags are not selected, so they cannot
// ride along in the download. Rows are not updated.

import "server-only";

import type { Actor } from "../auth/permissions";
import { prisma } from "../db";
import { isAttendanceStatus } from "../lms/attendance";
import { displayTimeZone, formatCivilDate, localDateOfInstant } from "../lms/timetable";
import { beginSpreadsheetExport, gateSpreadsheetExport, spreadsheetTarget, type SpreadsheetFailure } from "./access";
import {
  attendanceWindow,
  buildAttendanceFile,
  buildRosterFile,
  type AttendanceMark,
  type SpreadsheetFile,
  type SpreadsheetKind,
} from "./build";

export type SpreadsheetOfferingChoice = {
  id: string;
  label: string;
};

export async function listSpreadsheetOfferings(actor: Actor): Promise<SpreadsheetOfferingChoice[]> {
  const began = beginSpreadsheetExport(actor);
  if (!began.ok) return [];
  if (actor.role === "TEACHER") {
    if (actor.assignedOfferingIds.length === 0) return [];
    const rows = await prisma.courseOffering.findMany({
      where: { id: { in: actor.assignedOfferingIds }, active: true, section: { centerId: actor.centerId } },
      orderBy: [{ course: { title: "asc" } }, { section: { name: "asc" } }],
      select: offeringChoice,
    });
    return rows.map(choiceLabel);
  }
  const rows = await prisma.courseOffering.findMany({
    where: { section: { centerId: actor.centerId } },
    orderBy: [{ active: "desc" }, { course: { title: "asc" } }, { section: { name: "asc" } }],
    select: offeringChoice,
  });
  return rows.map(choiceLabel);
}

export async function loadSpreadsheetFile(
  actor: Actor | null,
  kind: SpreadsheetKind,
  query: { offeringId: string; from: string | null; to: string | null },
): Promise<{ ok: true; file: SpreadsheetFile } | SpreadsheetFailure> {
  const began = beginSpreadsheetExport(actor);
  if (!began.ok || !actor) return began.ok ? { ok: false, status: 401, message: "Sign in required.", code: "signin" } : began;
  const target = spreadsheetTarget(actor, query.offeringId);
  if (!target.ok) return target;
  const offering = await prisma.courseOffering.findFirst({
    where: target.where,
    select: {
      id: true,
      active: true,
      course: { select: { title: true } },
      section: {
        select: {
          id: true,
          name: true,
          centerId: true,
          center: { select: { name: true, timezone: true } },
        },
      },
    },
  });
  const gate = gateSpreadsheetExport(
    actor,
    offering
      ? { id: offering.id, centerId: offering.section.centerId, active: offering.active }
      : null,
  );
  if (!gate.ok || !offering) return gate.ok ? { ok: false, status: 404, message: "That subject was not found.", code: "missing" } : gate;

  const names = {
    centerName: offering.section.center.name,
    groupName: offering.section.name,
    subjectTitle: offering.course.title,
    madeOn: centreToday(offering.section.center.timezone),
  };
  if (kind === "roster") {
    const enrollments = await prisma.enrollment.findMany({
      where: { sectionId: offering.section.id },
      orderBy: { learner: { learnerCode: "asc" } },
      select: { status: true, learner: { select: { learnerCode: true, displayName: true } } },
    });
    return {
      ok: true,
      file: buildRosterFile({
        ...names,
        learners: enrollments.map((enrollment) => ({
          learnerCode: enrollment.learner.learnerCode,
          displayName: enrollment.learner.displayName,
          status: enrollment.status,
        })),
      }),
    };
  }
  if (kind === "gradebook") {
    return { ok: false, status: 403, message: "The gradebook spreadsheet is hidden.", code: "denied" };
  }

  const window = attendanceWindow(query.from, query.to);
  if (!window.ok) return window;
  const registers = await prisma.dailyClassAttendance.findMany({
    where: {
      sectionId: offering.section.id,
      takenOn: { gte: new Date(`${window.from}T00:00:00.000Z`), lte: new Date(`${window.to}T00:00:00.000Z`) },
    },
    orderBy: { takenOn: "asc" },
    select: {
      takenOn: true,
      savedAt: true,
      marks: {
        select: {
          learnerId: true,
          status: true,
          learner: { select: { learnerCode: true, displayName: true } },
        },
      },
    },
  });
  const enrollments = await prisma.enrollment.findMany({
    where: { sectionId: offering.section.id },
    select: {
      status: true,
      enrolledOn: true,
      withdrawnOn: true,
      completedOn: true,
      learner: { select: { id: true, learnerCode: true, displayName: true } },
    },
  });
  return {
    ok: true,
    file: buildAttendanceFile({
      ...names,
      from: window.from,
      to: window.to,
      learners: enrollments.map((enrollment) => ({
        id: enrollment.learner.id,
        learnerCode: enrollment.learner.learnerCode,
        displayName: enrollment.learner.displayName,
        enrolledOn: utcDay(enrollment.enrolledOn),
        status: enrollment.status,
        withdrawnOn: enrollment.withdrawnOn ? utcDay(enrollment.withdrawnOn) : null,
        completedOn: enrollment.completedOn ? utcDay(enrollment.completedOn) : null,
      })),
      sessions: registers.map((register) => ({
        sessionDate: register.takenOn.toISOString().slice(0, 10),
        cancelled: false,
        marks: register.marks.flatMap((mark) => {
          if (!isAttendanceStatus(mark.status)) return [];
          return [
            {
              learnerId: mark.learnerId,
              learnerCode: mark.learner.learnerCode,
              displayName: mark.learner.displayName,
              status: mark.status,
              receiptOrder: null,
              syncedAt: register.savedAt,
              createdAt: register.savedAt,
              clientEventId: mark.learnerId,
            } satisfies AttendanceMark,
          ];
        }),
      })),
    }),
  };
}

const offeringChoice = {
  id: true,
  active: true,
  course: { select: { title: true } },
  section: { select: { name: true } },
} as const;

function choiceLabel(row: {
  id: string;
  active: boolean;
  course: { title: string };
  section: { name: string };
}): SpreadsheetOfferingChoice {
  const label = `${row.course.title} — ${row.section.name}`;
  return { id: row.id, label: row.active ? label : `${label} (closed)` };
}

function utcDay(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function centreZone(timeZone: string): string {
  return displayTimeZone(timeZone) ?? "UTC";
}

function centreToday(timeZone: string): string {
  const zone = centreZone(timeZone);
  const local = localDateOfInstant(new Date(), zone);
  return local ? formatCivilDate(local) : new Date().toISOString().slice(0, 10);
}
