import { CountdownFlaps } from "./CountdownFlaps";
import styles from "./October13.module.css";

import { boardDate, longDate, nightTime } from "@/incubator/night";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { buffaloEpoch } from "@/time/buffaloDate";

/** The next night as split-flap tiles; flips to a countdown once watched. */
export function Board({ date }: { date: string }) {
  return (
    <section className={styles["board"]} aria-label="The next night">
      <p className={styles["label"]}>Next night</p>
      <p className={styles["bigFlaps"]}>
        <time dateTime={nightTime(date)}>
          <span className="sr-only">{longDate(date)}</span>
          <CountdownFlaps
            date={boardDate(date)}
            startsAt={buffaloEpoch(date, WEEKLY_COHORT_NIGHT.startTime)}
            endsAt={buffaloEpoch(date, WEEKLY_COHORT_NIGHT.endTime)}
          />
        </time>
      </p>
    </section>
  );
}
