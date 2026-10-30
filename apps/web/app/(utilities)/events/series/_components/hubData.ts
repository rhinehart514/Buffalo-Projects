import "server-only";

import { hostSlugLookup } from "../../_components/topicData";

import { eventFirstSeenAt, pastEventEntries } from "@/events/eventLedger";
import { getPublicEvents } from "@/events/publicIndex";
import type { PublishedEvent } from "@/events/schema";
import { todayIso } from "@/time/buffaloDate";

/** Everything a series or venue page reads, for today. */
export function loadHubContext() {
  const today = todayIso();
  return {
    today,
    events: getPublicEvents(today),
    past: pastEventEntries(today),
    hostSlug: hostSlugLookup(),
    firstSeenAt: (event: PublishedEvent) => eventFirstSeenAt(event),
  };
}
