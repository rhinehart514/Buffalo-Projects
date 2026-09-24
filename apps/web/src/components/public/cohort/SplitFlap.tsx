import type { CSSProperties } from "react";

import styles from "./SplitFlap.module.css";

import { franklin } from "@/fonts/franklin";
import { cn } from "@/lib/utils";

/**
 * Split-flap tiles: one dark leaf per character, words spaced apart. A tile
 * whose character changes flips down into place, left to right. `blank` keeps
 * the same leaves empty until the real value arrives. Decorative: callers put
 * the readable value in an accessible name or sr-only text.
 */
export function SplitFlap({
  text,
  blank = false,
  accent,
  tone = "ink",
  delay = 0,
  className,
}: {
  text: string;
  blank?: boolean;
  /** Index of the word drawn in the signal color. */
  accent?: number;
  tone?: "ink" | "signal";
  /** Milliseconds before the first tile flips. */
  delay?: number;
  className?: string;
}) {
  let tile = 0;
  return (
    <span
      aria-hidden
      data-tone={tone}
      className={cn(styles["flaps"], franklin.variable, className)}
      style={{ "--delay": `${delay}ms` } as CSSProperties}
    >
      {text.split(" ").map((word, index) => (
        <span
          // Words are positional: the weekday, day, and month never reorder.
          key={index}
          data-word={index}
          data-accent={index === accent || undefined}
          className={styles["word"]}
        >
          {[...word].map((char, place) => {
            const order = tile++;
            return (
              <span key={place} className={styles["flap"]}>
                {blank ? null : (
                  <span
                    // A new character remounts, which replays the flip.
                    key={char}
                    className={styles["char"]}
                    style={{ "--tile": order } as CSSProperties}
                  >
                    {char}
                  </span>
                )}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}
