import "server-only";

import { buffaloNowProjection, type BuffaloNowProjection } from "./buffaloNow";
import { publicCounts, type PublicCounts } from "./publicCounts";

import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";

/** Every shell render asks for these, so they are counted once per projection. */
let recent: {
  projection: BuffaloNowProjection;
  counts: PublicCounts;
} | null = null;

/** The live counts, from the same event read /events and the home page use. */
export async function readPublicCounts(): Promise<PublicCounts> {
  const [jobs, eventContext] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const projection = buffaloNowProjection(jobs, eventContext);
  if (recent?.projection === projection) {
    return recent.counts;
  }
  const counts = publicCounts(
    projection,
    eventContext.events,
    eventContext.today,
  );
  recent = { projection, counts };
  return counts;
}
