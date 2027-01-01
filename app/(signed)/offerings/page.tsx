import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoadingLine } from "@/components/i18n/loading-line";
import { Shell } from "@/components/ui";
import { EmptyState } from "@/src/components/ui/empty-state";
import { getTranslator } from "@/lib/i18n/server";
import { getActor } from "@/lib/auth/actor";
import { homeForRole } from "@/lib/auth/permissions";
import { listOfferings, offeringStatusLabel } from "@/lib/data/offerings";

export const instant = false;

export default function OfferingsPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; sectionId?: string }>;
}) {
  return (
    <Suspense fallback={<LoadingLine label="page.offerings.loading" />}>
      <OfferingsHome searchParams={searchParams} />
    </Suspense>
  );
}

async function OfferingsHome({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; sectionId?: string }>;
}) {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (actor.role !== "CENTER_DIRECTOR" && actor.role !== "ADMIN") redirect(homeForRole(actor.role));
  const { t } = await getTranslator();
  const query = await searchParams;
  const offerings = (await listOfferings(actor, query)) ?? [];
  return (
    <Shell title={t("page.offerings.title")} lede={t("page.offerings.lede")}>
      <p className="text-lg">
        <Link className="font-medium underline" href="/classes">
          Classes
        </Link>
        {" — "}
        {t("page.offerings.classesLinkHint")}
      </p>
      <p className="text-lg">
        <Link className="underline" href="/offerings/new">
          {t("page.offerings.link")}
        </Link>
      </p>
      {offerings.length === 0 ? (
        <EmptyState title={t("page.offerings.emptyTitle")}>{t("page.offerings.emptyBody")}</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {offerings.map((offering) => (
            <li key={offering.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-ink/15 p-4">
              <Link className="break-words text-lg font-semibold underline" href={`/offerings/${offering.id}`}>
                {offering.label}
              </Link>
              <span>
                {offeringStatusLabel(offering.active)} · {offering.centreName}
              </span>
              <span className="break-words">
                {offering.teacherNames.length > 0 ? offering.teacherNames.join(", ") : t("page.offerings.noTeacher")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  );
}