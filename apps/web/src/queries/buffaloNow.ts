import {
  type BuffaloNowEvent,
  type BuffaloNowJob,
  type BuffaloNowProjection,
  type BuffaloNowProjectionData,
  compileBuffaloNowProjection,
  projectionReadAt,
} from "./compileBuffaloNow";

import { BUNDLED_EVENT_RECORDS } from "@/events/liveRecords";
import type { EventsRead } from "@/events/publicIndex";
import { eventContextFromSource, readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { type PublicJobsRead, readPublicJobs } from "@/jobs/read";
import { todayIso } from "@/time/buffaloDate";

export type {
  BuffaloNowEvent,
  BuffaloNowJob,
  BuffaloNowProjection,
  BuffaloNowProjectionData,
};

/** A projection's `generatedAt` is never more than this old. */
const GENERATED_AT_WINDOW_MS = 60_000;

/**
 * Compiling the projection walks every published job and event, and a job
 * page asks for it on every render. An instance keeps the last one for as
 * long as the same openings are live and the events and the day are the same.
 * Which openings are live is checked on every ask, so a closed one is never
 * served from here.
 */
let recent: {
  live: PublicJobsRead;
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
  const { today } = events;
  const readAt = projectionReadAt(today, generatedAt);
  const live = readPublicJobs(readAt, jobs);
  const minute = Math.floor(Date.now() / GENERATED_AT_WINDOW_MS);
  const kept =
    recent?.live === live &&
    recent.events === events.events &&
    recent.today === today
      ? recent
      : null;
  if (kept && !generatedAt && kept.minute === minute) {
    return kept.projection;
  }
  // The same facts, checked again just now: only the stamp is new.
  const projection = kept
    ? {
        ...kept.projection,
        generatedAt: generatedAt ?? new Date().toISOString(),
      }
    : shared(compileBuffaloNowProjection(jobs, events, generatedAt, readAt));
  if (!generatedAt) {
    recent = { live, events: events.events, today, minute, projection };
  } else if (!kept) {
    // Asked for with its own stamp, so its facts are kept but not the stamp.
    recent = { live, events: events.events, today, minute: -1, projection };
  }
  return projection;
}

/** Many pages read the same lists, so none of them can change one. */
function shared(projection: BuffaloNowProjection): BuffaloNowProjection {
  const { data, evidence } = projection;
  data.jobs.forEach(Object.freeze);
  data.events.forEach(Object.freeze);
  Object.freeze(data.jobs);
  Object.freeze(data.events);
  Object.freeze(data);
  Object.freeze(evidence);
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
