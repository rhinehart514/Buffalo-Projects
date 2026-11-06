import "server-only";

import { hostSlugLookup } from "../../_components/topicData";

import { collectPastEventEntries } from "@/events/history";
import { readEventContext } from "@/events/readContext";
import type { PublishedEvent } from "@/events/schema";

/** Everything a series or venue page reads, for today. */
export async function loadHubContext() {
  const context = await readEventContext();
  const { today } = context;
  return {
    today,
    events: context.events,
    past: collectPastEventEntries(today, context.records, context.firstSeen),
    hostSlug: hostSlugLookup(),
    firstSeenAt: (event: PublishedEvent) =>
      context.firstSeen[event.id]?.firstSeenAt,
  };
}
