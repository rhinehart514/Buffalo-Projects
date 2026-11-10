import styles from "./Tracks.module.css";

import { cn } from "@/lib/utils";

/** What happened on one day of a track. */
export type TrackDay = "" | "you" | "them" | "due" | "late";

export interface Track {
  readonly id: string;
  readonly who: string;
  readonly subject: string;
  /** One entry per day across the window, oldest first. */
  readonly days: readonly TrackDay[];
  readonly figure?: string | undefined;
  /** Whose move it is, in the words to show. */
  readonly state: string;
}

/**
 * Everything between a person and anyone else, on one shared calendar. Each
 * track is a row of days: a square where you moved, an accent square where
 * they did, an outline on the day money is due. Today is the same column in
 * every row, so what is late is to its left and what is coming is to its right.
 */
export function Tracks({
  label,
  tracks,
  todayIndex,
  marks,
}: {
  label: string;
  tracks: readonly Track[];
  /** The column that is today. */
  todayIndex: number;
  /** Dates to print under the calendar, first to last. */
  marks: readonly string[];
}) {
  return (
    <div className={styles["tracks"]} role="list" aria-label={label}>
      {tracks.map((track) => (
        <div key={track.id} role="listitem" className={styles["track"]}>
          <div className={styles["what"]}>
            <span className={styles["subject"]}>{track.subject}</span>
            <span className={styles["who"]}>
              {track.who} · {track.state}
            </span>
          </div>
          <div aria-hidden className={styles["days"]}>
            {track.days.map((day, index) => (
              <span
                key={index}
                data-day={day || undefined}
                className={cn(
                  styles["day"],
                  index === todayIndex && styles["today"],
                )}
              />
            ))}
          </div>
          <span className={styles["figure"]}>{track.figure ?? ""}</span>
        </div>
      ))}
      <div aria-hidden className={styles["axis"]}>
        <span />
        <div className={styles["marks"]}>
          {marks.map((mark, index) => (
            <span key={`${mark}-${index}`}>{mark}</span>
          ))}
        </div>
        <span />
      </div>
    </div>
  );
}
