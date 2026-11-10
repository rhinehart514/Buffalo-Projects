import styles from "./Figures.module.css";

export interface Figure {
  readonly value: string;
  /** What the number counts. */
  readonly caption: string;
  /** One quiet qualifier: a date, a share, a name. */
  readonly sub?: string | undefined;
}

/**
 * The few numbers that sum a page up, set large in tabular numerals on one
 * baseline. No tiles: the figures are separated by space alone.
 */
export function Figures({
  label,
  figures,
}: {
  label: string;
  figures: readonly Figure[];
}) {
  return (
    <dl aria-label={label} className={styles["figures"]}>
      {figures.map((figure) => (
        <div key={figure.caption} className={styles["figure"]}>
          <dt className={styles["caption"]}>{figure.caption}</dt>
          <dd className={styles["value"]}>{figure.value}</dd>
          {figure.sub ? <dd className={styles["sub"]}>{figure.sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
