import { type FeedParseResult } from "./feedResult";
import { matchPageEvent, type SourcePageReader } from "./sourcePage";
import { pageFactsVenue } from "./venueCheck";
import { VENUE_ON_MEETUP } from "./venues";

import { todayIso as localDate } from "@/time/buffaloDate";

export interface MeetupVenueStats {
  /** Event pages consulted (cached or fetched). */
  pages: number;
  /** Records whose venue now comes from the event page. */
  filled: number;
  /** Records still shown as "Venue on Meetup": page unreadable or silent. */
  unavailable: number;
  /** Listed in the calendar export but cancelled on the event page. */
  cancelled: number;
}

export function emptyMeetupVenueStats(): MeetupVenueStats {
  return { pages: 0, filled: 0, unavailable: 0, cancelled: 0 };
}

function localDateOf(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : localDate(date);
}

/**
 * Meetup's calendar export has no LOCATION, so each event page's schema.org
 * data supplies the venue (or "Online"). Pages are read one at a time
 * through the shared, throttled, cached reader. When the page cannot be read
 * or states no location, the record keeps "Venue on Meetup" rather than a
 * blank or a guess.
 */
export async function fillMeetupVenues(
  result: FeedParseResult,
  read: SourcePageReader,
  stats: MeetupVenueStats = emptyMeetupVenueStats(),
): Promise<FeedParseResult> {
  const records = [];
  for (const record of result.records) {
    if (record.venue !== VENUE_ON_MEETUP) {
      records.push(record);
      continue;
    }
    stats.pages += 1;
    const page = await read(record.sourceUrl);
    const facts =
      page.outcome === "read"
        ? matchPageEvent(page.events, record, localDateOf)
        : null;
    if (facts?.status === "cancelled") {
      stats.cancelled += 1;
      result.cancelledCount += 1;
      result.listingText.delete(record.id);
      continue;
    }
    const venue = facts ? pageFactsVenue(facts) : null;
    if (venue) {
      stats.filled += 1;
      records.push({ ...record, venue });
    } else {
      stats.unavailable += 1;
      records.push(record);
    }
  }
  result.records = records;
  return result;
}
