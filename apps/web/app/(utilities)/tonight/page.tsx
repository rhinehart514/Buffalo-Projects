import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

// The page shares the plain list layout of /new-this-week.
import styles from "../new-this-week/NewThisWeekView.module.css";

import { readEventContext } from "@/events/readContext";
import { selectTonight, type TonightEvent } from "@/events/tonight";
import { isCohortNightDate } from "@/incubator/weeklyNight";
import { publicPageMetadata } from "@/lib/publicPages";
import {
  localWallMinutes as buffaloMinutes,
  shortClockLabel as clockLabel,
} from "@/time/buffaloDate";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Tonight in Buffalo | Buffalo Projects" },
  description:
    "Buffalo and Western New York events starting this evening, or the next ones coming up.",
  robots: { index: false, follow: true },
});

function longDay(date: string): string {
  return formatBuffaloDate(date, { weekday: "long", year: undefined });
}

function EventList({ events }: { events: readonly TonightEvent[] }) {
  return (
    <ol className={styles["list"]}>
      {events.map((event) => (
        <li key={event.id}>
          <span>
            {event.startMinutes === null
              ? "Time not listed"
              : clockLabel(event.startMinutes)}{" "}
            · {event.host}
          </span>
          <Link href={event.detailPath}>{event.name}</Link>
          {event.venue ? <p>{event.venue}</p> : null}
        </li>
      ))}
    </ol>
  );
}

/**
 * The printed QR at the Tuesday nights points here. On a cohort night it
 * still sends the room to the ship log (a 307, so the target can change
 * without reprinting); every other day it answers "what's on tonight?".
 */
export default async function TonightPage() {
  const now = new Date();
  const today = todayIso(now);
  if (isCohortNightDate(today)) {
    redirect("/shipped");
  }
  const context = await readEventContext(today);
  const selection = selectTonight(context.events, today, buffaloMinutes(now));
  const title =
    selection.kind === "tonight"
      ? "Tonight in Buffalo"
      : "Nothing listed tonight";

  return (
    <main className={`${styles["page"]} bp-system`}>
      <div className={styles["wrap"]}>
        <header className={styles["heading"]}>
          <p className={styles["eyebrow"]}>Buffalo Projects / Tonight</p>
          <h1>{title}</h1>
          <p className={styles["description"]}>
            {selection.kind === "tonight"
              ? `Events starting at 5 pm or later on ${longDay(today)}.`
              : selection.kind === "next"
                ? `No events in the index start this evening. These are the next ones, on ${longDay(selection.date)}.`
                : "No upcoming events are in the index right now."}{" "}
            Check the time and place on the organizer’s page before you go.
          </p>
        </header>
        <section aria-label="Events" className={styles["section"]}>
          {selection.kind === "none" ? null : (
            <EventList events={selection.events} />
          )}
          <p className={styles["note"]}>
            <Link href="/events">All Buffalo events</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
