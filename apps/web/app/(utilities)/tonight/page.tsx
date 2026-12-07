import type { Metadata } from "next";

import { EventGrid } from "../events/_components/EventGrid";
import { hostSlugLookup } from "../events/_components/topicData";

import { Link } from "@/components/common/Link";
import { IndexNote, IndexPage } from "@/components/patterns/IndexPage";
import { readEventContext } from "@/events/readContext";
import { selectTonight } from "@/events/tonight";
import { toRow } from "@/events/topicPages";
import { publicPageMetadata } from "@/lib/publicPages";
import { localWallMinutes as buffaloMinutes } from "@/time/buffaloDate";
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
 * The printed QR at the Tuesday nights points here. Every night, that one
 * included, it answers "what's on tonight?".
 */
export default async function TonightPage() {
  const now = new Date();
  const today = todayIso(now);
  const context = await readEventContext(today);
  const selection = selectTonight(context.events, today, buffaloMinutes(now));
  const title =
    selection.kind === "tonight"
      ? "Tonight in Buffalo"
      : "Nothing listed tonight";

  const listed = selection.kind === "none" ? [] : selection.events;
  const byId = new Map(context.events.map((event) => [event.id, event]));
  const hostSlug = hostSlugLookup();
  const rows = listed.flatMap((entry) => {
    const event = byId.get(entry.id);
    return event ? [toRow({ event, date: entry.date }, hostSlug)] : [];
  });
  return (
    <IndexPage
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
        <IndexNote>
          Check the time and place on the organizer’s page before you go.
        </IndexNote>
      }
    >
      {rows.length ? <EventGrid label="Events" rows={rows} /> : null}
    </IndexPage>
  );
}
