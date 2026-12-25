import styles from "./PublicMapShell.module.css";

import { Link } from "@/components/common/Link";
import { ArrowRight } from "@/icons";
import {
  groupRequisitions,
  PAY_NOT_POSTED,
  type RequisitionGroup,
} from "@/queries/jobListingPresentation";
import type { PublicMapOpening } from "@/search/types";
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
              {group.title}, {group.jobs.length} openings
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

function groupOpenings(
  openings: readonly PublicMapOpening[],
  employer: string,
): RequisitionGroup<GroupedOpening>[] {
  return groupRequisitions(
    openings.map(
      (opening): GroupedOpening => ({
        ...opening,
        employer,
        location: opening.locationLabel,
      }),
    ),
  );
}

function OpeningList({
  groups,
  label,
}: {
  groups: readonly RequisitionGroup<GroupedOpening>[];
  label: string;
}) {
  return (
    <ul aria-label={label}>
      {groups.map((group) => (
        <OpeningGroup key={group.key} group={group} />
      ))}
    </ul>
  );
}

/**
 * Rows the inspector lists before the employer's own page takes over: an
 * employer with 1,284 openings would otherwise render 1,284 links here.
 */
export const OPENING_PREVIEW_ROWS = 8;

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
  const fresh = groupOpenings(
    openings.filter((opening) => !opening.alwaysHiring),
    employer,
  );
  const alwaysHiring = openings.filter((opening) => opening.alwaysHiring);
  const freshShown = fresh.slice(0, OPENING_PREVIEW_ROWS);
  const alwaysShown = groupOpenings(alwaysHiring, employer).slice(
    0,
    OPENING_PREVIEW_ROWS - freshShown.length,
  );
  const freshCount = openings.length - alwaysHiring.length;
  return (
    <>
      {freshCount ? (
        <>
          <div className={styles["openingPreviewHeading"]}>
            <strong>Current openings</strong>
            <span>{freshCount.toLocaleString("en-US")}</span>
          </div>
          <OpeningList groups={freshShown} label="Current openings" />
        </>
      ) : null}
      {alwaysShown.length ? (
        <>
          <div className={styles["openingPreviewHeading"]}>
            <strong>Always hiring</strong>
            <span>{alwaysHiring.length.toLocaleString("en-US")}</span>
          </div>
          <p className={styles["openingPreviewNote"]}>
            Posted over 180 days ago and still listed.
          </p>
          <OpeningList groups={alwaysShown} label="Always hiring" />
        </>
      ) : null}
    </>
  );
}
