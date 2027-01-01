import type { ReactNode } from "react";
import { Card } from "@/src/components/ui/card";

export type DirectorSummaryView = {
  name: string;
  learnerCount: number;
  sectionCount: number;
  code: string;
};

export function DirectorDashboard({
  summary,
  notice,
}: {
  summary: DirectorSummaryView | null;
  notice: ReactNode;
}) {
  return (
    <>
      {summary ? (
        <Card aria-labelledby="center-summary-heading">
          <h2 id="center-summary-heading" className="sr-only">
            Centre summary
          </h2>
          <dl className="grid grid-cols-2 gap-4 text-lg">
            <div>
              <dt className="font-medium">Students</dt>
              <dd>{summary.learnerCount}</dd>
            </div>
            <div>
              <dt className="font-medium">Classes</dt>
              <dd>{summary.sectionCount}</dd>
            </div>
            <div className="col-span-2">
              <dt className="font-medium">Centre code</dt>
              <dd>{summary.code}</dd>
            </div>
          </dl>
        </Card>
      ) : null}
      {notice}
    </>
  );
}