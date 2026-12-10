import { ConfirmedTime } from "./ConfirmedTime";
import styles from "./JobTrust.module.css";

import { OutboundLink } from "@/components/common/OutboundLink";
import {
  confirmationPlace,
  type JobSourceConfirmation,
} from "@/jobs/listingTrust";

function SourceLink({
  confirmation,
  goPath,
}: {
  confirmation: JobSourceConfirmation;
  goPath: string | null;
}) {
  const label = confirmationPlace(confirmation);
  return confirmation.sourceUrl ? (
    <OutboundLink url={confirmation.sourceUrl} goPath={goPath}>
      {label}
    </OutboundLink>
  ) : (
    <>{label}</>
  );
}

/** True when a board that carries many employers showed someone else's job. */
function readFromBoard(
  confirmation: JobSourceConfirmation,
  employer: string | null,
): employer is string {
  if (confirmation.sourceIsEmployer || !employer?.trim()) {
    return false;
  }
  return (
    employer.trim().toLowerCase() !==
    confirmation.sourceName.trim().toLowerCase()
  );
}

/**
 * "Still on GEICO’s site as of 7:17 AM today." Only a clean scan of the job's
 * own source in this snapshot earns "still on"; otherwise the line gives the
 * last date the source showed the job. When a board listed another
 * employer's job, the line says whose job it is first: "ACV Auctions job,
 * read from 43North’s job board · checked 7:17 AM today."
 */
export function SourceConfirmationLine({
  confirmation,
  goPath,
  employer = null,
}: {
  confirmation: JobSourceConfirmation;
  /** The counted `/go/` route to the source page, when there is one. */
  goPath: string | null;
  /** The job's employer, named when the source is someone else's board. */
  employer?: string | null;
}) {
  const current = confirmation.state === "current";
  if (readFromBoard(confirmation, employer)) {
    return (
      <span className={styles["line"]} data-state={confirmation.state}>
        <span>
          {employer} job, read from{" "}
          <SourceLink confirmation={confirmation} goPath={goPath} /> ·{" "}
          <span className={styles["state"]}>
            {current ? "checked" : "last confirmed"}
          </span>{" "}
          <ConfirmedTime
            at={confirmation.at}
            precision={current ? "time" : "day"}
          />
          .
        </span>
      </span>
    );
  }
  return (
    <span className={styles["line"]} data-state={confirmation.state}>
      <span>
        {current ? (
          <>
            <span className={styles["state"]}>Still</span>
            {confirmation.sourceIsEmployer ? " on " : " listed on "}
            <SourceLink confirmation={confirmation} goPath={goPath} /> as of{" "}
            <ConfirmedTime at={confirmation.at} precision="time" />.
          </>
        ) : (
          <>
            <span className={styles["state"]}>Last confirmed</span>{" "}
            <ConfirmedTime at={confirmation.at} precision="day" /> at{" "}
            <SourceLink confirmation={confirmation} goPath={goPath} />.
          </>
        )}
      </span>
    </span>
  );
}
