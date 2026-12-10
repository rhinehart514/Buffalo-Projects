import "server-only";

import { calendarDaySchema, publicUrlSchema } from "@buffalo/schema";

import {
  type Corpus,
  type Coverage,
  type IntelligenceRecord,
  type PublicCorpusReader,
} from "./contracts";
import { sealRecord } from "./identity";
import { DISCONNECTED_KINDS } from "./policy";

import {
  readPublishedEvents,
  readPublishedEvent,
  type PublishedBuffaloRead,
} from "@/composition/publicReads";
import { readEventContext } from "@/events/readContext";
import { readPublishedJobs, readPublishedJob } from "@/jobs/publicRead";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { calendarDay } from "@/time/buffaloDate";

function url(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const parsed = publicUrlSchema.safeParse(
      new URL(value, PUBLIC_SITE_URL).toString(),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
function timestamp(value: string | null): string | null {
  if (!value || !Number.isFinite(Date.parse(value))) {
    return null;
  }
  return new Date(value).toISOString();
}
function day(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const parsed = calendarDaySchema.safeParse(value.slice(0, 10));
  return parsed.success ? parsed.data : null;
}
const common = {
  visibility: "public" as const,
  coordinates: null,
  requiresRevalidation: false,
};
type PublishedJob = PublishedBuffaloRead["jobs"][number];
type PublishedEvent = PublishedBuffaloRead["events"][number];

function fromPublishedJob(job: PublishedJob): IntelligenceRecord | null {
  const sourceUrl = url(job.sourceUrl);
  const details = url(job.detailPath);
  if (!sourceUrl || !details) {
    return null;
  }
  return sealRecord({
    ...common,
    kind: "job",
    domainId: job.id,
    title: job.title.slice(0, 300),
    summary: (job.description ?? "").slice(0, 5000),
    organization: job.employer.slice(0, 240),
    location: job.location?.slice(0, 300) ?? null,
    startsOn: null,
    expiresOn: day(job.deadline),
    url: details,
    actionUrl: url(job.applicationUrl),
    evidence: [
      {
        sourceId: job.sourceId,
        name: job.sourceName.slice(0, 240),
        url: sourceUrl,
        observedAt: timestamp(job.checkedAt),
        state: "observed",
      },
    ],
    relations: [
      {
        predicate: "published_by",
        targetId: job.organizationId,
        evidenceUrl: sourceUrl,
      },
    ],
  });
}

function fromPublishedEvent(event: PublishedEvent): IntelligenceRecord | null {
  const sourceUrl = url(event.sourceUrl);
  const details = url(event.detailPath);
  if (!sourceUrl || !details || !day(event.upcomingDate)) {
    return null;
  }
  return sealRecord({
    ...common,
    kind: "event",
    domainId: event.id,
    title: event.name.slice(0, 300),
    summary: `${event.audience}. ${event.type}. ${event.dateOrCadence}`.slice(
      0,
      5000,
    ),
    organization: event.host.slice(0, 240),
    location: event.venue.slice(0, 300),
    startsOn: day(event.upcomingDate),
    expiresOn: day(event.upcomingDate),
    url: details,
    actionUrl: sourceUrl,
    evidence: [
      {
        sourceId: event.sourceId,
        name: event.host.slice(0, 240),
        url: sourceUrl,
        observedAt: timestamp(event.checkedAt),
        state: "observed",
      },
    ],
    relations: [
      {
        predicate: "hosted_by",
        targetId: event.organizationId,
        evidenceUrl: sourceUrl,
      },
      ...(event.placeId
        ? [
            {
              predicate: "located_at" as const,
              targetId: event.placeId,
              evidenceUrl: sourceUrl,
            },
          ]
        : []),
    ],
  });
}

export function fromPublishedBuffalo(
  published: PublishedBuffaloRead,
): IntelligenceRecord[] {
  return [
    ...published.jobs.map(fromPublishedJob),
    ...published.events.map(fromPublishedEvent),
  ].filter((record) => record !== null);
}

export interface SourceDependencies {
  jobs?: (
    now: Date,
  ) => readonly PublishedJob[] | Promise<readonly PublishedJob[]>;
  events?: (
    today: string,
  ) => readonly PublishedEvent[] | Promise<readonly PublishedEvent[]>;
  getJob?: (
    id: string,
    now: Date,
  ) => PublishedJob | null | Promise<PublishedJob | null>;
  getEvent?: (
    id: string,
    today: string,
  ) => PublishedEvent | null | Promise<PublishedEvent | null>;
}
export function createPublicCorpusReader(
  dependencies: SourceDependencies = {},
): PublicCorpusReader {
  const sources = {
    jobs: dependencies.jobs ?? ((now: Date) => readPublishedJobs(now).jobs),
    events:
      dependencies.events ??
      (async (today: string) =>
        readPublishedEvents(today, (await readEventContext(today)).events)),
    getJob: dependencies.getJob ?? readPublishedJob,
    getEvent:
      dependencies.getEvent ??
      (async (id: string, today: string) =>
        readPublishedEvent(id, today, (await readEventContext(today)).events)),
  };
  return {
    async read(now): Promise<Corpus> {
      // Snapshot reads are independent, so they share one wait.
      const [jobs, events] = await Promise.all([
        sources.jobs(now),
        sources.events(calendarDay(now)),
      ]);
      const records = [
        ...jobs.map(fromPublishedJob),
        ...events.map(fromPublishedEvent),
      ].filter((record) => record !== null);
      const coverage: Coverage[] = ["job", "event"].map((kind) => ({
        kind: kind as "job" | "event",
        status: "available",
        count: records.filter((record) => record.kind === kind).length,
        detail:
          "Current published snapshot, not a live crawl of all Buffalo sources.",
      }));
      for (const kind of DISCONNECTED_KINDS) {
        coverage.push({
          kind,
          status: "not_connected",
          count: 0,
          detail:
            "Not indexed as a standalone discovery kind. No inferred inventory is substituted.",
        });
      }
      return {
        records,
        coverage: coverage.sort((a, b) => a.kind.localeCompare(b.kind)),
      };
    },
    async revalidate(record, now) {
      switch (record.kind) {
        case "ask":
        case "space":
        case "exhibit":
        case "output":
          // Asks, Spaces, Exhibits and Weekly output were cut; a stored one never revalidates.
          return null;
        case "job": {
          const job = await sources.getJob(record.domainId, now);
          return job ? fromPublishedJob(job) : null;
        }
        case "event": {
          const event = await sources.getEvent(
            record.domainId,
            calendarDay(now),
          );
          return event ? fromPublishedEvent(event) : null;
        }
        default:
          return null;
      }
    },
  };
}
