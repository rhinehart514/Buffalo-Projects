import type { ReactNode } from "react";

import styles from "./DoorMoment.module.css";

import "@/tokens/profileInstrument.css";

/**
 * One calm moment for the door: a headline, one line, the door itself, and
 * what else is possible underneath. No card; the lake field is the page.
 */
export function DoorMoment({
  title,
  lead,
  children,
  aside,
  below,
  role,
}: {
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
  /** Quiet alternatives under the door. */
  aside?: ReactNode;
  /** Opened on request under the alternatives, such as a password form. */
  below?: ReactNode;
  role?: "status";
}) {
  return (
    <div data-instrument className={styles["moment"]} role={role}>
      <div className={styles["column"]}>
        <h1 className={styles["title"]}>{title}</h1>
        {lead ? <p className={styles["lead"]}>{lead}</p> : null}
        {children ? <div className={styles["door"]}>{children}</div> : null}
        {aside ? <div className={styles["aside"]}>{aside}</div> : null}
        {below ? <div className={styles["below"]}>{below}</div> : null}
      </div>
    </div>
  );
}
