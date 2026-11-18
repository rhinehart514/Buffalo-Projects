import type { ReactNode } from "react";

import styles from "./Rows.module.css";

import { cn } from "@/lib/utils";

/**
 * A table with no rules. Every row is the same four things on shared edges:
 * what it is, a quiet second line, a figure set in tabular numerals on the
 * right edge, and one way in. Columns line up across rows because the rows
 * share the table's grid; nothing is boxed or divided.
 */
export function Rows({
  label,
  lead,
  children,
  className,
  quiet = false,
}: {
  /** Keep the name for assistive technology only, when a heading above already says it. */
  quiet?: boolean;
  /** The table's name, set quietly above it. Also its accessible name. */
  label: string;
  /** One sentence that sums the table up, at statement size. */
  lead?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      data-slot="rows"
      aria-label={label}
      className={cn(styles["block"], className)}
    >
      {quiet ? null : <p className={styles["label"]}>{label}</p>}
      {lead ? <p className={styles["sum"]}>{lead}</p> : null}
      <ul className={styles["table"]}>{children}</ul>
    </section>
  );
}

export function Row({
  lead,
  detail,
  note,
  figure,
  action,
  weight = 1,
  broken = false,
}: {
  lead: string;
  /** Who stands behind it, or when: the quiet second line. */
  detail?: string | undefined;
  /** What is missing or wrong, in a coloured word. */
  note?: string | undefined;
  figure?: string | undefined;
  action?: ReactNode;
  /** 1 at full strength, toward 0.4 as the fact behind the row fades. */
  weight?: number;
  /** The fact no longer holds. */
  broken?: boolean;
}) {
  return (
    <li data-slot="row" className={styles["row"]} style={{ opacity: weight }}>
      <div className={styles["what"]}>
        <span className={cn(styles["lead"], broken && styles["broken"])}>
          {lead}
        </span>
        {detail ? <span className={styles["detail"]}>{detail}</span> : null}
        {note ? <span className={styles["note"]}>{note}</span> : null}
      </div>
      <span className={styles["figure"]}>{figure ?? ""}</span>
      <span className={styles["action"]}>{action}</span>
    </li>
  );
}
