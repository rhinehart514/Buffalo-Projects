import { compileBuffaloNowProjection } from "./compileBuffaloNow";
import type { QueryProjection } from "./projection";
import type {
  PublishedJobsEvidenceRead,
  PublishedEventRead,
} from "./publicReads";

import { BUNDLED_EVENT_RECORDS } from "@/events/liveRecords";
import type { EventsRead } from "@/events/publicIndex";
import { eventContextFromSource, readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import type { PublishedOpeningRead } from "@/jobs/publicRead";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { todayIso } from "@/time/buffaloDate";

export interface BuffaloNowJob extends PublishedOpeningRead {
  readonly image: BuffaloNowImage | null;
  readonly markerImage?: BuffaloNowImage | null;
  readonly organizationPath?: string;
}

export type BuffaloNowEvent = Omit<
  PublishedEventRead,
  "seriesKey" | "upcomingDate"
> & {
  readonly seriesKey?: string;
  readonly upcomingDate?: string | null;
};

interface BuffaloNowImage {
  readonly localPath: string;
  readonly alt: string;
  readonly sourceUrl: string;
}

export interface BuffaloNowProjectionData {
  readonly asOf: string;
  readonly activeDomains: readonly ["jobs", "events"];
  readonly counts: {
    readonly currentOpenings: number;
    readonly upcomingEvents: number;
  };
  readonly jobs: readonly BuffaloNowJob[];
  readonly events: readonly BuffaloNowEvent[];
  readonly jobsEvidence: PublishedJobsEvidenceRead;
}

export type BuffaloNowProjection = QueryProjection<
  "buffalo-now",
  BuffaloNowProjectionData
>;

/**
 * Compiling the projection walks every published job and event (about 100 ms
 * of CPU), and a job page asks for it on every render. An instance reuses it
 * for a minute, or until the day, the openings or the events change.
 */
const PROJECTION_WINDOW_MS = 60_000;
let recent: {
  jobs: PublishedJobsSnapshot;
  events: EventsRead["events"];
  today: string;
  minute: number;
  projection: BuffaloNowProjection;
} | null = null;

/** Compile public domain truth for horizontal, accountless Buffalo surfaces. */
export function buffaloNowProjection(
  jobs: PublishedJobsSnapshot,
  events: EventsRead,
  generatedAt?: string,
): BuffaloNowProjection {
  if (generatedAt) {
    return compileBuffaloNowProjection(jobs, events, generatedAt);
  }
  const { today } = events;
  const minute = Math.floor(Date.now() / PROJECTION_WINDOW_MS);
  if (
    recent?.jobs === jobs &&
    recent.events === events.events &&
    recent.today === today &&
    recent.minute === minute
  ) {
    return recent.projection;
  }
  const projection = compileBuffaloNowProjection(jobs, events);
  recent = { jobs, events: events.events, today, minute, projection };
  return projection;
}

/** The projection for an entry that needs nothing else from the jobs or events it loads. */
export async function readBuffaloNowProjection(): Promise<BuffaloNowProjection> {
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return buffaloNowProjection(jobs, events);
}

/**
 * The bundled jobs and events alone, without what the store published since
 * or what Organizations said. Only for scripts that run with neither
 * (scripts/alerts-digest.ts, tests/support/printJobCollections.ts); the site
 * reads `readBuffaloNowProjection`.
 */
export function bundledBuffaloNow(
  today = todayIso(),
  generatedAt?: string,
): BuffaloNowProjection {
  return buffaloNowProjection(
    PUBLISHED_JOBS_SNAPSHOT,
    eventContextFromSource(today, BUNDLED_EVENT_RECORDS),
    generatedAt,
  );
}
