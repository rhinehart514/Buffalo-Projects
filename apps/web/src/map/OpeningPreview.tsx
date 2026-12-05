import styles from "./PublicMapShell.module.css";
import type { PublicMapOpening } from "./types";

import { Link } from "@/components/common/Link";
import { ArrowRight } from "@/icons";
import {
  groupRequisitions,
  PAY_NOT_POSTED,
  type RequisitionGroup,
} from "@/queries/jobListingPresentation";
import { formatBuffaloDate } from "@/time/buffaloDate";

type GroupedOpening = PublicMapOpening & {
  readonly employer: string;
  readonly location: string;
  readonly postedAt?: string | null;
};

function OpeningLink({
  opening,
  label,
  detail,
}: {
  opening: PublicMapOpening;
  label: string;
  detail: string;
}) {
  return (
    <Link href={opening.detailPath}>
      <span>
        <strong>{label}</strong>
        <small>{detail}</small>
      </span>
      <ArrowRight aria-hidden />
    </Link>
  );
}

function OpeningGroup({ group }: { group: RequisitionGroup<GroupedOpening> }) {
  const first = group.jobs[0]!;
  if (group.jobs.length === 1) {
    return (
      <li>
        <OpeningLink
          opening={first}
          label={first.title}
          detail={first.locationLabel}
        />
      </li>
    );
  }
  return (
    <li className={styles["openingGroup"]}>
      <details>
        <summary>
          <span>
            <strong>
              {group.title} — {group.jobs.length} openings
            </strong>
            <small>{first.locationLabel}</small>
          </span>
          <span className={styles["openingGroupToggle"]}>Show</span>
        </summary>
        <ul>
          {group.jobs.map((opening, index) => (
            <li key={opening.id}>
              <OpeningLink
                opening={opening}
                label={
                  opening.postedAt
                    ? `Opening posted ${formatBuffaloDate(opening.postedAt, { year: undefined })}`
                    : `Opening ${index + 1}`
                }
                detail={opening.compensation ?? PAY_NOT_POSTED}
              />
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

function OpeningList({
  openings,
  employer,
  label,
}: {
  openings: readonly PublicMapOpening[];
  employer: string;
  label: string;
}) {
  const groups = groupRequisitions(
    openings.map(
      (opening): GroupedOpening => ({
        ...opening,
        employer,
        location: opening.locationLabel,
      }),
    ),
  );
  return (
    <ul aria-label={label}>
      {groups.map((group) => (
        <OpeningGroup key={group.key} group={group} />
      ))}
    </ul>
  );
}

/**
 * An employer's current openings in the Map inspector: fresh postings first,
 * identical requisitions in one expandable row, and postings over 180 days old
 * under "Always hiring".
 */
export function OpeningPreview({
  openings,
  employer,
}: {
  openings: readonly PublicMapOpening[];
  employer: string;
}) {
  const fresh = openings.filter((opening) => !opening.alwaysHiring);
  const alwaysHiring = openings.filter((opening) => opening.alwaysHiring);
  return (
    <>
      {fresh.length ? (
        <>
          <div className={styles["openingPreviewHeading"]}>
            <strong>Current openings</strong>
            <span>{fresh.length.toLocaleString("en-US")}</span>
          </div>
          <OpeningList
            openings={fresh}
            employer={employer}
            label="Current openings"
          />
        </>
      ) : null}
      {alwaysHiring.length ? (
        <>
          <div className={styles["openingPreviewHeading"]}>
            <strong>Always hiring</strong>
            <span>{alwaysHiring.length.toLocaleString("en-US")}</span>
          </div>
          <p className={styles["openingPreviewNote"]}>
            Posted over 180 days ago and still listed.
          </p>
          <OpeningList
            openings={alwaysHiring}
            employer={employer}
            label="Always hiring"
          />
        </>
      ) : null}
    </>
  );
}
