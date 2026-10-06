import styles from "./OpeningNightCard.module.css";

import { SplitFlap } from "@/components/public/cohort/SplitFlap";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CalendarPlus, Crosshair, MapPin } from "@/icons";
import { flapDate, longDate } from "@/incubator/night";
import {
  OPENING_NIGHT,
  openingNightCountdown,
  openingNightWhen,
  type OpeningNightPhase,
} from "@/incubator/openingNight";

/**
 * The opening, pinned above the Map's results until its doors close. It is
 * an invitation to a celebration, so it asks for nothing but a calendar slot.
 */
export function OpeningNightCard({
  phase,
  now,
  onLocate,
}: {
  phase: OpeningNightPhase;
  now: number;
  onLocate: () => void;
}) {
  const countdown = openingNightCountdown(phase, now);
  return (
    <article
      className={styles["card"]}
      data-phase={phase}
      aria-labelledby="opening-night-title"
    >
      <div className={styles["top"]}>
        <time dateTime={`${OPENING_NIGHT.date}T${OPENING_NIGHT.startTime}`}>
          <span className="sr-only">{longDate(OPENING_NIGHT.date)}</span>
          <SplitFlap
            text={flapDate(OPENING_NIGHT.date)}
            accent={0}
            className={styles["flaps"]}
          />
        </time>
        <p className={styles["kicker"]}>
          <strong>Opening night · {countdown}</strong>
          <span>Hosted by Buffalo Projects</span>
        </p>
      </div>
      <h2 id="opening-night-title">{OPENING_NIGHT.title}</h2>
      <p className={styles["summary"]}>{OPENING_NIGHT.summary}</p>
      <ul className={styles["facts"]}>
        <li>{openingNightWhen}</li>
        <li>
          <MapPin aria-hidden weight="fill" />
          {OPENING_NIGHT.address}
        </li>
        <li>{OPENING_NIGHT.cost} · all are welcome</li>
      </ul>
      <div className={styles["actions"]}>
        <ButtonLink size="sm" href={OPENING_NIGHT.calendarPath}>
          <CalendarPlus aria-hidden />
          Add to calendar
        </ButtonLink>
        <ButtonLink size="sm" variant="outline" href={OPENING_NIGHT.detailPath}>
          Details
        </ButtonLink>
        <Button
          size="icon"
          variant="outline"
          className={styles["locate"]}
          aria-label="Show opening night on the map"
          onClick={onLocate}
        >
          <Crosshair aria-hidden />
        </Button>
      </div>
    </article>
  );
}
