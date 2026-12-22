import type { ReactNode } from "react";

import styles from "./RecordActions.module.css";

/**
 * What a person can do with a job, an event, a funding program or an
 * organization, always in the same order: the one move that leaves for the
 * source (blue), Save beside Send, Add to a project, then anything quieter.
 */
export function RecordActions({
  primary,
  note,
  save,
  send,
  project,
  children,
}: {
  /** Apply or Register: the page's one blue button. */
  primary?: ReactNode;
  /** Where the primary move goes, in a few words. */
  note?: ReactNode;
  save?: ReactNode;
  send?: ReactNode;
  project?: ReactNode;
  /** Quieter moves, such as "Ask if it’s still open". */
  children?: ReactNode;
}) {
  return (
    <div className={styles["actions"]} data-record-actions="">
      {primary}
      {note ? <p className={styles["note"]}>{note}</p> : null}
      {save || send ? (
        <div className={styles["pair"]}>
          {save}
          {send}
        </div>
      ) : null}
      {project}
      {children ? <div className={styles["more"]}>{children}</div> : null}
    </div>
  );
}
