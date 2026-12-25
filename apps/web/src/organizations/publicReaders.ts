import type { OrganizationProjectionReaders } from "./projections";

import { getIndexableEvents, type EventsRead } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import { getPublicJobs } from "@/jobs/read";

/** The published jobs and events an Organization's projection is built from. */
export function organizationReaders(
  jobs: PublishedJobsSnapshot,
  events: EventsRead,
): OrganizationProjectionReaders {
  return {
    listJobs: () => getPublicJobs(new Date(), jobs),
    listEvents: () => getIndexableEvents(events),
  };
}

export async function readOrganizationReaders(): Promise<OrganizationProjectionReaders> {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return organizationReaders(jobs, events);
}
