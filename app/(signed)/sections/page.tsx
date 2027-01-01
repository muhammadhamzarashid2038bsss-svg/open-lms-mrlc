import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CreateGroupForm } from "@/components/manage-forms";
import { LoadingLine } from "@/components/i18n/loading-line";
import { Shell } from "@/components/ui";
import { EmptyState } from "@/src/components/ui/empty-state";
import { getTranslator } from "@/lib/i18n/server";
import { getActor } from "@/lib/auth/actor";
import { homeForRole } from "@/lib/auth/permissions";
import { listLearnerGroups, listManagedCentres } from "@/lib/data/learner-groups";

export const instant = false;

export default function SectionsPage() {
  return (
    <Suspense fallback={<LoadingLine label="page.groups.loading" />}>
      <SectionsHome />
    </Suspense>
  );
}

async function SectionsHome() {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (actor.role !== "CENTER_DIRECTOR" && actor.role !== "ADMIN") redirect(homeForRole(actor.role));
  const { t } = await getTranslator();
  const groups = (await listLearnerGroups(actor)) ?? [];
  const centres = await listManagedCentres(actor);
  return (
    <Shell title={t("page.groups.title")} lede={t("page.groups.lede")}>
      <p className="text-lg">
        <Link className="font-medium underline" href="/classes">
          Classes
        </Link>
        {" — "}
        {t("page.groups.classesLinkHint")}
      </p>
      {groups.length === 0 ? (
        <EmptyState title={t("page.groups.emptyTitle")}>{t("page.groups.emptyBody")}</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <li key={group.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-ink/15 p-4">
              <Link className="break-words text-lg font-semibold underline" href={`/sections/${group.id}`}>
                {group.name}
              </Link>
              <span>
                {group.centreName} ·{" "}
                {group.learnerCount === 1
                  ? t("page.groups.countStudentsOne", { count: group.learnerCount })
                  : t("page.groups.countStudentsMany", { count: group.learnerCount })}
              </span>
              {group.offerings.length === 0 ? (
                <span>{t("page.groups.noSubjectLinked")}</span>
              ) : (
                <span className="break-words">{group.offerings.map((offering) => offering.label).join(", ")}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <CreateGroupForm centres={centres} />
    </Shell>
  );
}