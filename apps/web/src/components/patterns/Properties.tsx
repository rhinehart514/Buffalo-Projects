import type { ReactNode } from "react";

import styles from "./Properties.module.css";

import { SectionHead } from "@/components/patterns/PageHead";

/**
 * A titled group of label and value pairs: a record's properties down its
 * rail, or the facts beside a list. `note` is small print under them.
 */
export function Properties({
  title,
  note = null,
  children,
}: {
  title?: string | undefined;
  note?: ReactNode;
  /** `Property` rows; nothing renders no list. */
  children?: ReactNode;
}) {
  return (
    <div className={styles["properties"]}>
      {title ? <SectionHead title={title} /> : null}
      {children ? <dl className={styles["list"]}>{children}</dl> : null}
      {note}
    </div>
  );
}

export function Property({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className={styles["property"]}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
