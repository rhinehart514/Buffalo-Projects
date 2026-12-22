import { collectPastEventEntries } from "@/events/history";
import { type NewEvent, newEvents } from "@/events/newEvents";
import type { EventReadContext } from "@/events/readContext";

/** What /events?new=1 lists, and the count its chip on /events says. */
export function newEventsOf({
  events,
  records,
  firstSeen,
  snapshot,
  today,
}: EventReadContext): NewEvent[] {
  return newEvents({
    events,
    today,
    past: collectPastEventEntries(today, records, firstSeen),
    firstSeen,
    asOf: snapshot.generatedAt,
  });
}
