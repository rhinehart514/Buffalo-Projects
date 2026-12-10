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
import { findComposedJob } from "@/composition/runtime";
import { jobOccupation } from "@/jobs/facts";
import { applyDestination, applyLabel } from "@/jobs/listingTrust";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import { payLabel, payWithDate } from "@/jobs/organizationPresentation";
import { currentJobsSnapshot } from "@/jobs/organizationRecord";
import { jobDescriptionHtml } from "@/jobs/publishedDescriptions";
import { employerStatedPay, jobSourceConfirmation } from "@/jobs/trust";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { organizationMark } from "@/organizations/marks";
import { type PlacePhoto, placePhoto } from "@/places/photos";
import { PAY_NOT_POSTED } from "@/queries/jobListingPresentation";
import { formatBuffaloDate } from "@/time/buffaloDate";

function formatDate(value: string | null): string {
  return value ? formatBuffaloDate(value) : "Not listed";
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
      ? ([
          ["Occupation (O*NET)", `${occupation.title} (read by model)`],
        ] as const)
      : []),
  ];
  return (
    <Peek
      title={view.title}
      subtitle={`${view.employer} · ${view.location}`}
      mark={
        <Mark name={view.employer} src={organizationMark(view.employer)?.src} />
      }
      cover={
        townPhoto ? (
          <PeekCover
            src={townPhoto.src}
            alt={townPhoto.alt}
            credit={<PhotoCredit photo={townPhoto} />}
          />
        ) : null
      }
      action={
        view.continuationUrl ? (
          <PeekAction
            note={`Opens ${applyDestination(view.continuationUrl, confirmation)}`}
          >
            <ButtonLink
              variant="primary"
              render={
                <OutboundLink
                  url={view.continuationUrl}
                  goPath={outboundPathForDetail(view.detailPath)}
                >
                  {applyLabel(confirmation.sourceIsEmployer)}
                </OutboundLink>
              }
            >
              {applyLabel(confirmation.sourceIsEmployer)}
            </ButtonLink>
          </PeekAction>
        ) : null
      }
    >
      <p className={styles["check"]}>
        <SourceConfirmationLine
          confirmation={confirmation}
          goPath={outboundPathForDetail(view.detailPath, "source")}
          employer={view.employer}
        />
      </p>
      <PeekFacts
        facts={facts.map(([label, value]) => ({
          label,
          value,
          unstated: value === "Not listed" || value === PAY_NOT_POSTED,
        }))}
      />
      {descriptionHtml ? (
        <PeekSection title="From the posting">
          <div
            className={detail["description"]}
            dangerouslySetInnerHTML={{ __html: descriptionHtml }}
          />
        </PeekSection>
      ) : null}
      {occupation ? <PeekNote>{ONET_ATTRIBUTION}</PeekNote> : null}
    </Peek>
  );
}
