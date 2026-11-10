import type { CSSProperties } from "react";

import styles from "./Reach.module.css";
import { reachShare } from "./reachGeometry";

export interface Rung {
  readonly id: string;
  readonly who: string;
  readonly figure: string;
  readonly amountUsd: number;
  /** Nothing is missing: the person can walk through today. */
  readonly ready: boolean;
  /** What is missing, in the words to show. */
  readonly missing?: string | undefined;
  /** Where the figure was read, and when. */
  readonly source: string;
  readonly href: string;
}

/**
 * How far a person can sell without a formal bid, as a ladder. Each rung is a
 * run of squares whose length is the size of contract that buyer can award.
 * A rung you can reach today is in the accent; one waiting on papers is faint.
 */
export function Reach({
  label,
  rungs,
}: {
  label: string;
  rungs: readonly Rung[];
}) {
  return (
    <ul aria-label={label} className={styles["ladder"]}>
      {rungs.map((rung) => (
        <li key={rung.id} className={styles["rung"]}>
          <span className={styles["who"]}>{rung.who}</span>
          <span
            aria-hidden
            data-ready={rung.ready}
            className={styles["run"]}
            style={{ "--share": reachShare(rung.amountUsd) } as CSSProperties}
          />
          <span className={styles["figure"]}>{rung.figure}</span>
          <span className={styles["state"]}>
            {rung.ready ? "Ready now" : (rung.missing ?? "")}
            {" · "}
            <a href={rung.href} target="_blank" rel="noreferrer">
              {rung.source}
            </a>
          </span>
        </li>
      ))}
    </ul>
  );
}
