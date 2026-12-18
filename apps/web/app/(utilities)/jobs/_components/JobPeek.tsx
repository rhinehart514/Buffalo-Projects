import styles from "./JobPeek.module.css";
import { SourceConfirmationLine } from "./JobTrust";

import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import {
  Peek,
  PeekAction,
  PeekCover,
  PeekFacts,
  PeekNote,
  PeekSection,
} from "@/components/patterns/Peek";
import detail from "@/components/public/PublicDetail.module.css";
import { ButtonLink } from "@/components/ui/Button";
import { Mark } from "@/components/ui/Mark";
import { findComposedJob } from "@/composition/objects";
import { jobOccupation } from "@/jobs/facts";
import { applyDestination, applyLabel } from "@/jobs/listingTrust";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import { payLabel, payWithDate } from "@/jobs/organizationPresentation";
import { currentJobsSnapshot } from "@/jobs/organizationRecord";
import { jobDescriptionHtml } from "@/jobs/publishedDescriptions";
import { payHeldBack } from "@/jobs/publishedSnapshot";
import { employerStatedPay, jobSourceConfirmation } from "@/jobs/trust";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { organizationMark } from "@/organizations/marks";
import { type PlacePhoto, placePhoto } from "@/places/photos";
import {
  PAY_IN_POSTING_TEXT,
  PAY_NOT_POSTED,
} from "@/queries/jobListingPresentation";
import { formatBuffaloDate } from "@/time/buffaloDate";

function formatDate(value: string | null): string {
  return value ? formatBuffaloDate(value) : "Not listed";
}

function isUnstated(value: string): boolean {
  return value === "Not listed" || value === "Unknown";
}

/** Who took the town's photo and under what license, linked. */
function PhotoCredit({ photo }: { photo: PlacePhoto }) {
  return (
    <>
      {photo.author},{" "}
      <a href={photo.licenseUrl} rel="license noreferrer">
        {photo.license}
      </a>
      ,{" "}
      <a href={photo.sourceUrl} rel="noreferrer">
        {photo.via}
      </a>
    </>
  );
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
      <PeekNote>
        This role is no longer in the current listings.{" "}
        <Link href={`/jobs/${encodeURIComponent(jobId)}`}>Open its page</Link>{" "}
        for what we last saw.
      </PeekNote>
    );
  }
  const { view, record } = composed;
  const confirmation = jobSourceConfirmation(record, currentJobsSnapshot());
  const pay = employerStatedPay(record);
  const occupation = jobOccupation(record);
  const descriptionHtml = jobDescriptionHtml(record.id, record);
  const townSlug = view.locationPath?.split("/").at(-1);
  const townPhoto = townSlug ? placePhoto(townSlug) : null;
  const payLine = pay
    ? payWithDate(record, pay, formatDate)
    : payHeldBack(record)
      ? PAY_IN_POSTING_TEXT
      : PAY_NOT_POSTED;
  // What the source said, each a line; what it left out goes on one quiet
  // line, so the facts that are there are the ones a reader scans.
  const facts: readonly (readonly [string, string])[] = [
    [
      "Employment type",
      view.employmentType === "Unknown" ? "Not listed" : view.employmentType,
    ],
    ["Work mode", view.workMode],
    ["Posted by employer", formatDate(record.postedAt)],
    ["Deadline", formatDate(view.deadline)],
    ...(occupation
      ? ([
          ["Occupation (O*NET)", `${occupation.title} (read by model)`],
        ] as const)
      : []),
  ];
  const stated = facts.filter(([, value]) => !isUnstated(value));
  const unstated = facts
    .filter(([, value]) => isUnstated(value))
    .map(([label]) => label.toLocaleLowerCase("en-US"));
  // The verdict first: is it still up at the source, what it pays, and the
  // way to apply. The town's photo comes last, small, so the panel never
  // opens on an empty frame while the picture loads.
  return (
    <Peek
      title={view.title}
      subtitle={`${view.employer} · ${view.location.replace(/, US$/u, "")}`}
      mark={
        <Mark name={view.employer} src={organizationMark(view.employer)?.src} />
      }
    >
      <div className={styles["verdict"]}>
        <p className={styles["check"]}>
          <SourceConfirmationLine
            confirmation={confirmation}
            goPath={outboundPathForDetail(view.detailPath, "source")}
            employer={view.employer}
          />
        </p>
        <p className={styles["pay"]} data-unstated={pay ? undefined : ""}>
          <span className="sr-only">{payLabel(record)}: </span>
          {payLine}
        </p>
        {view.continuationUrl ? (
          <PeekAction
            note={`Opens ${applyDestination(view.continuationUrl, confirmation)}`}
          >
            <ButtonLink
              variant="primary"
              render={
                <OutboundLink
                  url={view.continuationUrl}
                  goPath={outboundPathForDetail(view.detailPath)}
                  data-apply-job={record.id}
                >
                  {applyLabel(confirmation.sourceIsEmployer)}
                </OutboundLink>
              }
            >
              {applyLabel(confirmation.sourceIsEmployer)}
            </ButtonLink>
          </PeekAction>
        ) : null}
      </div>
      {stated.length ? (
        <PeekFacts facts={stated.map(([label, value]) => ({ label, value }))} />
      ) : null}
      {unstated.length ? (
        <PeekNote>Not published by the source: {unstated.join(", ")}.</PeekNote>
      ) : null}
      {descriptionHtml ? (
        <PeekSection title="From the posting">
          <div
            className={detail["description"]}
            dangerouslySetInnerHTML={{ __html: descriptionHtml }}
          />
        </PeekSection>
      ) : null}
      {occupation ? <PeekNote>{ONET_ATTRIBUTION}</PeekNote> : null}
      {townPhoto ? (
        <div className={styles["town"]}>
          <PeekCover
            src={townPhoto.src}
            alt={townPhoto.alt}
            credit={<PhotoCredit photo={townPhoto} />}
          />
        </div>
      ) : null}
    </Peek>
  );
}
