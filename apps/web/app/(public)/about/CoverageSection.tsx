import styles from "./About.module.css";

import { DetailSection } from "@/components/patterns/Detail";
import { COVERAGE_LOG } from "@/jobs/coverageLog";

/**
 * Which jobs are in and which are out, in words. The code that decides is
 * `src/jobs/jobScope.ts`; change both together.
 */
export function CoverageSection() {
  return (
    <DetailSection id="coverage" title="Which jobs we cover">
      <p>
        We cover the employers on our source list: every company on the 43North
        portfolio jobs board (43North requires the companies it invests in to
        operate in Buffalo), plus the employers and public bodies in our source
        registry, each checked to hire in Western New York. A company counts as
        a Western New York company only if it is on that list.
      </p>
      <h3 className="font-medium text-ink">Included</h3>
      <ul className="max-w-(--page-measure) list-disc space-y-2 pl-5">
        <li>
          Openings at a place in the eight counties (Erie, Niagara, Chautauqua,
          Cattaraugus, Allegany, Genesee, Orleans and Wyoming), including hybrid
          roles and remote roles tied to a local office.
        </li>
        <li>
          Fully remote openings that US residents can apply for, at a Western
          New York company, even when the posting names no local place.
        </li>
      </ul>
      <h3 className="font-medium text-ink">Left out</h3>
      <ul className="max-w-(--page-measure) list-disc space-y-2 pl-5">
        <li>
          On-site or hybrid openings outside Western New York, even at a local
          company.
        </li>
        <li>
          Remote openings limited to other countries, or that never say who can
          apply.
        </li>
        <li>
          43North board listings posted more than 90 days ago, or more than 30
          days ago when we cannot confirm the employer’s own posting.
        </li>
      </ul>
      <h3 className="font-medium text-ink">Remote jobs</h3>
      <p>
        A remote opening with no local office shows{" "}
        <strong className="font-medium text-ink">Remote (US)</strong> as its
        location. It never appears on a town page, and the monthly jobs report
        and the WNY tech hiring report leave it out, because they count jobs
        located in Western New York.
      </p>
      <details className={styles["log"]}>
        <summary>Every change to what we cover</summary>
        <ul className="mt-3 max-w-(--page-measure) space-y-3 text-body">
          {COVERAGE_LOG.map((entry) => (
            <li key={`${entry.date}:${entry.change}`}>
              <time dateTime={entry.date} className="text-ink">
                {entry.date}
              </time>{" "}
              {entry.change}
            </li>
          ))}
        </ul>
      </details>
    </DetailSection>
  );
}
