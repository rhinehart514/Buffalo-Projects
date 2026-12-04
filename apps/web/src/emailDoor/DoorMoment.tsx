import type { ReactNode } from "react";

import styles from "./DoorMoment.module.css";

import { FormPage } from "@/components/patterns/FormPage";

/**
 * One calm moment for the door: a headline, one line, the door itself, and
 * what else is possible underneath. No card: the column sits on the canvas.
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
    <div data-instrument role={role}>
      <FormPage title={title} lede={lead}>
        {children}
        {aside ? <div className={styles["aside"]}>{aside}</div> : null}
        {below ? <div className={styles["below"]}>{below}</div> : null}
      </FormPage>
    </div>
  );
}
