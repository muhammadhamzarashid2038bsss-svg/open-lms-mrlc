"use client";

import { useActionState } from "react";
import {
  addClassSubjectsAction,
  addExistingStudentAction,
  applyStudentImportAction,
  assignSubjectTeacherAction,
  createClassAction,
  createStudentAction,
  createTeacherAccountAction,
  previewStudentImportAction,
  reassignSubjectTeacherAction,
  renameClassAction,
  setClassTeacherAction,
  type FormState,
} from "@/app/actions/class-setup";
import { STANDARD_SUBJECTS } from "@/lib/class-setup-subjects";
import type { ClassDetail } from "@/lib/data/class-setup";
import { Alert } from "@/src/components/ui/alert";
import { Card, FormActions, FormCard, FormFields } from "@/src/components/ui/card";
import { buttonClass, inputClass, labelClass } from "./ui";

const initial: FormState = {};

function ErrorText({ state }: { state: FormState }) {
  return state.error ? <Alert result variant="error" title="Not saved">{state.error}</Alert> : null;
}

export function CreateClassForm({ centres }: { centres: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createClassAction, initial);
  return (
    <FormCard action={action}>
      <h2 className="text-xl font-semibold">New class</h2>
      <ErrorText state={state} />
      <FormFields>
        {centres.length > 1 ? (
          <label className={labelClass}>
            Centre
            <select className={inputClass} name="centerId" required defaultValue={centres[0]?.id}>
              {centres.map((centre) => (
                <option key={centre.id} value={centre.id}>
                  {centre.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className={labelClass}>
          Class name
          <input className={inputClass} name="name" required minLength={2} />
        </label>
      </FormFields>
      <FormActions>
        <button className={buttonClass} type="submit" disabled={pending}>
          Create class
        </button>
      </FormActions>
    </FormCard>
  );
}

export function CreateTeacherForm() {
  const [state, action, pending] = useActionState(createTeacherAccountAction, initial);
  return (
    <FormCard action={action}>
      <h2 className="text-xl font-semibold">New teacher</h2>
      <p className="text-base leading-6 text-zinc-700">
        A volunteer is a teacher with no class of their own. Each teacher gets a separate login.
      </p>
      <ErrorText state={state} />
      <FormFields>
        <label className={labelClass}>
          Name
          <input className={inputClass} name="displayName" required minLength={2} />
        </label>
        <label className={labelClass}>
          Email
          <input className={inputClass} name="email" type="email" required />
        </label>
        <label className={labelClass}>
          Password
          <input className={inputClass} name="password" type="password" required minLength={8} />
        </label>
      </FormFields>
      <FormActions>
        <button className={buttonClass} type="submit" disabled={pending}>
          Create teacher
        </button>
      </FormActions>
    </FormCard>
  );
}

export function ClassSetupForms({ detail }: { detail: ClassDetail }) {
  return (
    <div className="flex flex-col gap-6">
      <RenameClassForm sectionId={detail.id} name={detail.name} />
      <ClassTeacherForm detail={detail} />
      <SubjectsForm detail={detail} />
      {detail.subjects.map((subject) => (
        <SubjectTeachersForm key={subject.offeringId} sectionId={detail.id} subject={subject} teachers={detail.teachers} />
      ))}
      <StudentsForm detail={detail} />
    </div>
  );
}

function RenameClassForm({ sectionId, name }: { sectionId: string; name: string }) {
  const [state, action, pending] = useActionState(renameClassAction, initial);
  return (
    <FormCard action={action}>
      <h2 className="text-xl font-semibold">Class name</h2>
      <ErrorText state={state} />
      <input type="hidden" name="sectionId" value={sectionId} />
      <label className={labelClass}>
        Name
        <input className={inputClass} name="name" required minLength={2} defaultValue={name} />
      </label>
      <FormActions>
        <button className={buttonClass} type="submit" disabled={pending}>
          Save name
        </button>
      </FormActions>
    </FormCard>
  );
}

function ClassTeacherForm({ detail }: { detail: ClassDetail }) {
  const [state, action, pending] = useActionState(setClassTeacherAction, initial);
  return (
    <FormCard action={action}>
      <h2 className="text-xl font-semibold">Class teacher</h2>
      <p className="text-base leading-6 text-zinc-700">
        One class teacher looks after this class. A teacher can be class teacher of only one class.
      </p>
      <ErrorText state={state} />
      <input type="hidden" name="sectionId" value={detail.id} />
      <p className="text-lg">{detail.classTeacher ? detail.classTeacher.name : "No class teacher yet."}</p>
      <label className={labelClass}>
        Choose class teacher
        <select className={inputClass} name="teacherId" required defaultValue={detail.classTeacher?.teacherId ?? ""}>
          <option value="" disabled>
            Choose a teacher
          </option>
          {detail.teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacher.name}
            </option>
          ))}
        </select>
      </label>
      <FormActions>
        <button className={buttonClass} type="submit" disabled={pending}>
          Save class teacher
        </button>
      </FormActions>
    </FormCard>
  );
}

function SubjectsForm({ detail }: { detail: ClassDetail }) {
  const [state, action, pending] = useActionState(addClassSubjectsAction, initial);
  return (
    <FormCard action={action}>
      <h2 className="text-xl font-semibold">Subjects</h2>
      <p className="text-base leading-6 text-zinc-700">Tick the subjects this class studies. None are chosen in advance.</p>
      <ErrorText state={state} />
      <input type="hidden" name="sectionId" value={detail.id} />
      <ul className="flex flex-col gap-2">
        {STANDARD_SUBJECTS.map((title) => {
          const already = detail.subjects.some((subject) => subject.title === title);
          return (
            <li key={title}>
              <label className="flex min-h-11 items-center gap-3 text-lg">
                <input type="checkbox" name="subject" value={title} disabled={already} />
                {title}
                {already ? " · already added" : ""}
              </label>
            </li>
          );
        })}
      </ul>
      <label className={labelClass}>
        Add another subject
        <input className={inputClass} name="extraSubject" />
      </label>
      <FormActions>
        <button className={buttonClass} type="submit" disabled={pending}>
          Add subjects
        </button>
      </FormActions>
    </FormCard>
  );
}

function SubjectTeachersForm({
  sectionId,
  subject,
  teachers,
}: {
  sectionId: string;
  subject: ClassDetail["subjects"][number];
  teachers: ClassDetail["teachers"];
}) {
  const [assignState, assignAction, assignPending] = useActionState(assignSubjectTeacherAction, initial);
  const [reassignState, reassignAction, reassignPending] = useActionState(reassignSubjectTeacherAction, initial);
  return (
    <Card>
      <h2 className="text-xl font-semibold">{subject.title} teachers</h2>
      <p className="text-base leading-6 text-zinc-700">A subject can have more than one teacher.</p>
      <ul className="flex flex-col gap-3">
        {subject.teachers.map((teacher) => (
          <li key={teacher.assignmentId} className="rounded-xl border border-ink/15 p-3">
            <p className="text-lg">{teacher.name}</p>
            <form action={reassignAction} className="mt-2 flex flex-col gap-2">
              <input type="hidden" name="sectionId" value={sectionId} />
              <input type="hidden" name="assignmentId" value={teacher.assignmentId} />
              <label className={labelClass}>
                Reassign to
                <select className={inputClass} name="incomingTeacherId" required defaultValue="">
                  <option value="" disabled>
                    Choose a teacher
                  </option>
                  {teachers
                    .filter((choice) => choice.id !== teacher.teacherId)
                    .map((choice) => (
                      <option key={choice.id} value={choice.id}>
                        {choice.name}
                      </option>
                    ))}
                </select>
              </label>
              <button className={buttonClass} type="submit" disabled={reassignPending}>
                Reassign teacher
              </button>
            </form>
          </li>
        ))}
      </ul>
      {reassignState.error ? <Alert result variant="error" title="Not saved">{reassignState.error}</Alert> : null}
      <form action={assignAction} className="flex flex-col gap-3">
        <ErrorText state={assignState} />
        <input type="hidden" name="sectionId" value={sectionId} />
        <input type="hidden" name="offeringId" value={subject.offeringId} />
        <label className={labelClass}>
          Add a teacher
          <select className={inputClass} name="teacherId" required defaultValue="">
            <option value="" disabled>
              Choose a teacher
            </option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </select>
        </label>
        <button className={buttonClass} type="submit" disabled={assignPending}>
          Add teacher
        </button>
      </form>
    </Card>
  );
}

function StudentsForm({ detail }: { detail: ClassDetail }) {
  const [createState, createAction, createPending] = useActionState(createStudentAction, initial);
  const [addState, addAction, addPending] = useActionState(addExistingStudentAction, initial);
  const [previewState, previewAction, previewPending] = useActionState(previewStudentImportAction, initial);
  const [importState, importAction, importPending] = useActionState(applyStudentImportAction, initial);
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <h2 className="text-xl font-semibold">Students</h2>
        {detail.students.length === 0 ? <p className="text-lg">No student is in this class yet.</p> : null}
        <ul className="flex flex-col gap-2">
          {detail.students.map((student) => (
            <li key={student.learnerId} className="text-lg">
              {student.displayName} · {student.learnerCode}
            </li>
          ))}
        </ul>
      </Card>
      <FormCard action={createAction}>
        <h2 className="text-xl font-semibold">Add a student</h2>
        <ErrorText state={createState} />
        <input type="hidden" name="sectionId" value={detail.id} />
        <FormFields>
          <label className={labelClass}>
            Name
            <input className={inputClass} name="displayName" required />
          </label>
          <label className={labelClass}>
            Student code
            <input className={inputClass} name="learnerCode" required />
          </label>
          <label className={labelClass}>
            Age band
            <select className={inputClass} name="ageBand" required defaultValue="AGE_9_11">
              <option value="UNDER_6">Under 6</option>
              <option value="AGE_6_8">6 to 8</option>
              <option value="AGE_9_11">9 to 11</option>
              <option value="AGE_12_14">12 to 14</option>
              <option value="AGE_15_17">15 to 17</option>
              <option value="AGE_18_24">18 to 24</option>
              <option value="AGE_25_PLUS">25 or older</option>
            </select>
          </label>
          <label className={labelClass}>
            PIN
            <input className={inputClass} name="pin" required pattern="\d{4}" maxLength={4} />
          </label>
        </FormFields>
        <FormActions>
          <button className={buttonClass} type="submit" disabled={createPending}>
            Add student
          </button>
        </FormActions>
      </FormCard>
      <FormCard action={addAction}>
        <h2 className="text-xl font-semibold">Move or add an existing student</h2>
        <ErrorText state={addState} />
        <input type="hidden" name="sectionId" value={detail.id} />
        <label className={labelClass}>
          Student
          <select className={inputClass} name="learnerId" required defaultValue="">
            <option value="" disabled>
              Choose a student
            </option>
            {detail.otherStudents.map((student) => (
              <option key={student.learnerId} value={student.learnerId}>
                {student.displayName} · {student.learnerCode}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-3 text-lg">
          <input type="checkbox" name="move" value="yes" />
          Move from their current class and keep that class in their history
        </label>
        <FormActions>
          <button className={buttonClass} type="submit" disabled={addPending}>
            Save student
          </button>
        </FormActions>
      </FormCard>
      <FormCard action={previewAction}>
        <h2 className="text-xl font-semibold">Import students</h2>
        <p className="text-base leading-6 text-zinc-700">
          One row per student: name, student code, PIN. Preview first. Use invented names for testing.
        </p>
        <ErrorText state={previewState} />
        <label className={labelClass}>
          CSV
          <textarea className={inputClass} name="csv" rows={5} />
        </label>
        {previewState.preview ? <pre className="whitespace-pre-wrap text-base">{previewState.preview}</pre> : null}
        <FormActions>
          <button className={buttonClass} type="submit" disabled={previewPending}>
            Preview import
          </button>
        </FormActions>
      </FormCard>
      <FormCard action={importAction}>
        <h2 className="text-xl font-semibold">Save previewed students</h2>
        <ErrorText state={importState} />
        <input type="hidden" name="sectionId" value={detail.id} />
        <label className={labelClass}>
          Same CSV as the preview
          <textarea className={inputClass} name="csv" rows={5} />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-lg">
          <input type="checkbox" name="confirm" value="yes" />
          I checked the preview
        </label>
        <FormActions>
          <button className={buttonClass} type="submit" disabled={importPending}>
            Save students
          </button>
        </FormActions>
      </FormCard>
    </div>
  );
}
