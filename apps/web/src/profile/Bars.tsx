import type { CSSProperties } from "react";

import styles from "./Instrument.module.css";

function levelOf(count: number, most: number, levels: number): number {
  return count === 0
    ? 0
    : Math.max(1, Math.min(levels, Math.ceil((count / most) * levels)));
}

/** A bar's height and its place in line, which is how long it waits to grow. */
function at(index: number, height: number | undefined): CSSProperties {
  // SAFETY: a custom property is a valid style key that React's type omits.
  return { height, "--i": index } as CSSProperties;
}

/** Twelve weeks as bars: height and tone are the count, the last one is now. */
export function Bars({
  weeks,
  label,
}: {
  weeks: readonly number[];
  label: string;
}) {
  const most = Math.max(1, ...weeks);
  return (
    <span className={styles["bars"]} role="img" aria-label={label}>
      {weeks.map((count, index) => (
        <span
          key={index}
          data-level={levelOf(count, most, 3)}
          data-now={index === weeks.length - 1}
          style={at(
            index,
            count === 0
              ? undefined
              : Math.max(7, Math.round((count / most) * 24)),
          )}
        />
      ))}
    </span>
  );
}
