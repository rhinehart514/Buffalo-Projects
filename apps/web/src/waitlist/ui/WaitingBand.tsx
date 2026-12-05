"use client";

import css from "./WaitingBand.module.css";

import { Link } from "@/components/common/Link";
import fi from "@/profile/Instrument.module.css";

/** 1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st. */
export function ordinal(place: number): string {
  const lastTwo = place % 100;
  const last = place % 10;
  const suffix =
    lastTwo >= 11 && lastTwo <= 13
      ? "th"
      : last === 1
        ? "st"
        : last === 2
          ? "nd"
          : last === 3
            ? "rd"
            : "th";
  return `${place}${suffix}`;
}

/** What the band says first: where the person stands in line. */
export function waitingLead(place: number | null): string {
  if (place === 1) {
    return "You’re on the waitlist, and you’re next in line.";
  }
  if (place !== null) {
    return `You’re on the waitlist, ${ordinal(place)} in line.`;
  }
  return "You’re on the waitlist.";
}

/**
 * Where a waiting person stands: that they are in line, their place (which
 * only they see), that people are let in by hand, and the way to change what
 * they told us or leave.
 */
export function WaitingBand({ place }: { place: number | null }) {
  return (
    <section className={css["band"]} aria-label="Your place on the waitlist">
      {place !== null ? (
        <p className={css["figure"]} aria-hidden>
          <b>{place}</b>
          <span>in line</span>
        </p>
      ) : null}
      <div className={css["words"]}>
        <p className={css["lead"]}>{waitingLead(place)}</p>
        <p className={css["more"]}>
          We let people in by hand, and we look at what people are making when
          we do. We’ll email you when you’re in, and your profile opens then.
          {place !== null ? " Only you can see your place." : null}
        </p>
      </div>
      <div className={css["moves"]}>
        <Link href="/beta" className={fi["quiet"]} data-size="small">
          Change your answer
        </Link>
        <Link href="/beta" className={fi["quiet"]} data-size="small">
          Leave the list
        </Link>
      </div>
    </section>
  );
}
