import { BUNDLED_EVENT_RECORDS } from "@/events/liveRecords";
import {
  eventContextFromSource,
  type EventReadContext,
} from "@/events/readContext";
import type { PublishedEvent } from "@/events/schema";
import { jobsSnapshotFrom, type JobsSnapshot } from "@/jobs/organizationRecord";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { EMPTY_ORGANIZATION_RECORD_READ } from "@/organizationRecord/said";
import {
  buffaloNowProjection,
  type BuffaloNowProjection,
} from "@/queries/buffaloNow";
import { todayIso } from "@/time/buffaloDate";

/** The bundled jobs, as a page has them when no Organization has said anything. */
export const BUNDLED_JOBS: JobsSnapshot = jobsSnapshotFrom(
  PUBLISHED_JOBS_SNAPSHOT,
  EMPTY_ORGANIZATION_RECORD_READ,
);

/** The same snapshot with some of it changed. */
export function jobsWith(changes: Partial<JobsSnapshot>): JobsSnapshot {
  return { ...BUNDLED_JOBS, ...changes };
}

export function bundledEventContext(today = todayIso()): EventReadContext {
  return eventContextFromSource(today, BUNDLED_EVENT_RECORDS);
}

export function bundledEvents(today?: string): readonly PublishedEvent[] {
  return bundledEventContext(today).events;
}

export function bundledProjection(
  today?: string,
  generatedAt?: string,
): BuffaloNowProjection {
  return buffaloNowProjection(
    BUNDLED_JOBS,
    bundledEventContext(today),
    generatedAt,
  );
}
