import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { HubNote, HubPage, HubRow, HubRows } from "../_components/HubPage";

import { readEventContext } from "@/events/readContext";
import { selectTonight } from "@/events/tonight";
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

  const events = selection.kind === "none" ? [] : selection.events;
  return (
    <HubPage
      crumbs={[{ label: "Events", href: "/events" }]}
      title={title}
      summary={
        selection.kind === "tonight"
          ? `Events starting at 5 pm or later on ${longDay(today)}.`
          : selection.kind === "next"
            ? `No events in the index start this evening. These are the next ones, on ${longDay(selection.date)}.`
            : "No upcoming events are in the index right now."
      }
      actions={<Link href="/events">All Buffalo events</Link>}
      more={
        <HubNote>
          Check the time and place on the organizer’s page before you go.
        </HubNote>
      }
    >
      {events.length ? (
        <HubRows label="Events">
          {events.map((event) => (
            <HubRow
              key={event.id}
              href={event.detailPath}
              meta={`${
                event.startMinutes === null
                  ? "Time not listed"
                  : clockLabel(event.startMinutes)
              } · ${event.host}`}
              title={event.name}
              detail={event.venue}
            />
          ))}
        </HubRows>
      ) : null}
    </HubPage>
  );
}
