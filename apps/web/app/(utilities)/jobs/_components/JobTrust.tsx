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

/**
 * "Still on GEICO’s site as of 7:17 AM today." Only a clean scan of the job's
 * own source in this snapshot earns "still on"; otherwise the line gives the
 * last date the source showed the job.
 */
export function SourceConfirmationLine({
  confirmation,
  goPath,
}: {
  confirmation: JobSourceConfirmation;
  /** The counted `/go/` route to the source page, when there is one. */
  goPath: string | null;
}) {
  const current = confirmation.state === "current";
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

/** The row-sized form: "Confirmed today" or "Last confirmed on Oct 14". */
export function SourceConfirmationBadge({
  confirmation,
}: {
  confirmation: JobSourceConfirmation;
}) {
  const current = confirmation.state === "current";
  return (
    <span className={styles["badge"]} data-state={confirmation.state}>
      <span>
        <span className={styles["state"]}>
          {current ? "Confirmed" : "Last confirmed"}
        </span>{" "}
        <ConfirmedTime at={confirmation.at} precision="day" month="short" />
      </span>
    </span>
  );
}
