import Link from "next/link";

import styles from "./JobPeek.module.css";
import { SourceConfirmationLine } from "./JobTrust";

import { OutboundLink } from "@/components/common/OutboundLink";
import detail from "@/components/public/PublicDetail.module.css";
import { ButtonLink } from "@/components/ui/Button";
import { findComposedJob } from "@/composition/runtime";
import { jobOccupation } from "@/jobs/facts";
import { confirmationPlace } from "@/jobs/listingTrust";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import { payLabel, payWithDate } from "@/jobs/organizationPresentation";
import { currentJobsSnapshot } from "@/jobs/organizationRecord";
import { jobDescriptionHtml } from "@/jobs/publishedDescriptions";
import { employerStatedPay, jobSourceConfirmation } from "@/jobs/trust";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { PAY_NOT_POSTED } from "@/queries/jobListingPresentation";
import { formatBuffaloDate } from "@/time/buffaloDate";

function formatDate(value: string | null): string {
  return value ? formatBuffaloDate(value) : "Not listed";
}

/**
 * A role as it opens beside the jobs grid: what a person decides on (pay,
 * place, the source check, the posting itself) and the way to apply. The
 * full page at the same address keeps everything else.
 */
export function JobPeek({ jobId }: { jobId: string }) {
  const composed = findComposedJob(jobId);
  if (!composed) {
    return (
      <p className={styles["gone"]}>
        This role is no longer in the current listings.{" "}
        <Link href={`/jobs/${encodeURIComponent(jobId)}`}>Open its page</Link>{" "}
        for what we last saw.
      </p>
    );
  }
  const { view, record } = composed;
  const confirmation = jobSourceConfirmation(record, currentJobsSnapshot());
  const pay = employerStatedPay(record);
  const occupation = jobOccupation(record);
  const descriptionHtml = jobDescriptionHtml(record.id, record);
  const facts: readonly (readonly [string, string])[] = [
    [
      payLabel(record),
      pay ? payWithDate(record, pay, formatDate) : PAY_NOT_POSTED,
    ],
    ["Location", view.location],
    [
      "Employment type",
      view.employmentType === "Unknown" ? "Not listed" : view.employmentType,
    ],
    ["Work mode", view.workMode],
    ["Posted by employer", formatDate(record.postedAt)],
    ["Deadline", formatDate(view.deadline)],
    ...(occupation
      ? ([["Occupation (O*NET)", `${occupation.title} (classified)`]] as const)
      : []),
  ];
  return (
    <article className={styles["peek"]}>
      <header className={styles["head"]}>
        <h2 className={styles["title"]}>{view.title}</h2>
        <p className={styles["subtitle"]}>
          {view.employer} · {view.location}
        </p>
      </header>
      {view.continuationUrl ? (
        <div className={styles["apply"]}>
          <ButtonLink
            variant="primary"
            render={
              <OutboundLink
                url={view.continuationUrl}
                goPath={outboundPathForDetail(view.detailPath)}
              >
                Apply at source ↗
              </OutboundLink>
            }
          >
            Apply at source ↗
          </ButtonLink>
          <span className={styles["destination"]}>
            Opens {confirmationPlace(confirmation)}
          </span>
        </div>
      ) : null}
      <p className={styles["check"]}>
        <SourceConfirmationLine
          confirmation={confirmation}
          goPath={outboundPathForDetail(view.detailPath, "source")}
        />
      </p>
      <dl className={styles["facts"]}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd
              data-unstated={
                value === "Not listed" || value === PAY_NOT_POSTED || undefined
              }
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {descriptionHtml ? (
        <div className={styles["description"]}>
          <h3>From the posting</h3>
          <div
            className={detail["description"]}
            dangerouslySetInnerHTML={{ __html: descriptionHtml }}
          />
        </div>
      ) : null}
      {occupation ? (
        <p className={styles["attribution"]}>{ONET_ATTRIBUTION}</p>
      ) : null}
    </article>
  );
}
