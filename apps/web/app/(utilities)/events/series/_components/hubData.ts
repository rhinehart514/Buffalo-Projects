import "server-only";

import { cache } from "react";

import { hostSlugLookup } from "../../_components/topicData";

import { collectPastEventEntries } from "@/events/history";
import { readEventContext } from "@/events/readContext";
import type { PublishedEvent } from "@/events/schema";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";

// The page and its metadata both read it; one request builds it once.
export const loadHubContext = cache(async () => {
  const [jobs, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const { today } = context;
  return {
    today,
    events: context.events,
    past: collectPastEventEntries(today, context.records, context.firstSeen),
    hostSlug: hostSlugLookup(jobs, context),
    firstSeenAt: (event: PublishedEvent) =>
      context.firstSeen[event.id]?.firstSeenAt,
  };
});
