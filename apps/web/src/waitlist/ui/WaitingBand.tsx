"use client";

import Link from "next/link";

import css from "./WaitingBand.module.css";
import { ordinal } from "./WaitingContext";

import fi from "@/profile/Instrument.module.css";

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
 * The quiet band over a waiting person's board: that they are in line, their
 * place (which only they see), that people are let in by hand, and the way
 * to change what they told us or leave.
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
          we do. Until then your profile is private to you, and you can put
          projects on it now.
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
