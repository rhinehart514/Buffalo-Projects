import "server-only";

import { collectPastEventEntries } from "./history";
import { currentEventRecords } from "./liveRecords";
import type { EventSourceRecord, PublishedEvent } from "./schema";
import { type PastEventEntry } from "./series";

import type { FirstSeenEntries } from "@/changes/firstSeen";
import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";

/**
 * When Buffalo Projects first published an event page: its first-seen ledger
 * entry, else undefined. A sitemap lastmod from this date moves only when the
 * page is new, never on each refresh.
 */
export function eventFirstSeenAt(
  event: Pick<PublishedEvent, "id">,
  ledger: FirstSeenEntries = currentEventRecords().firstSeen ??
    FIRST_SEEN_LEDGER.events,
): string | undefined {
  return ledger[event.id]?.firstSeenAt;
}

/** Server reads default to the ledger captured with the current record version. */
export function pastEventEntries(
  today: string,
  records: readonly EventSourceRecord[] = currentEventRecords().records,
  ledger: FirstSeenEntries = currentEventRecords().firstSeen ??
    FIRST_SEEN_LEDGER.events,
): PastEventEntry[] {
  return collectPastEventEntries(today, records, ledger);
}
