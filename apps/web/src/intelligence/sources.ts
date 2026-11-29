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
import {
  listPublicSpaceProjections,
  resolvePublicSpaceProjection,
} from "@/composition/publicSpaces";
import { readEventContext } from "@/events/readContext";
import { getPublicExhibit, listPublicExhibits } from "@/exhibits/service";
import { readPublishedJobs, readPublishedJob } from "@/jobs/publicRead";
import { getPublicAsk, listPublicAsks } from "@/projectAsks/service";
import type { PublicSpaceProjection } from "@/spaces/projections";
import { calendarDay } from "@/time/buffaloDate";
import { getPublicOutput, listPublicOutputs } from "@/weeklyProduction/service";

const site = "https://buffaloprojects.com";
function url(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const parsed = publicUrlSchema.safeParse(new URL(value, site).toString());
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

function fromAsk(
  ask: NonNullable<Awaited<ReturnType<typeof getPublicAsk>>>,
): IntelligenceRecord | null {
  if (ask.status !== "open") {
    return null;
  }
  return sealRecord({
    ...common,
    kind: "ask",
    domainId: ask.id,
    requiresRevalidation: true,
    title: ask.title.slice(0, 300),
    summary: ask.text.slice(0, 5000),
    organization: null,
    location: null,
    startsOn: null,
    expiresOn: ask.expiresOn,
    url: ask.url,
    actionUrl: ask.responseUrl,
    evidence: [
      {
        sourceId: `ask:${ask.id}`,
        name: "Project publisher",
        url: ask.url,
        observedAt: timestamp(ask.updatedAt),
        state: "declared",
      },
    ],
    relations: [],
  });
}
function fromExhibit(
  exhibit: NonNullable<Awaited<ReturnType<typeof getPublicExhibit>>>,
): IntelligenceRecord {
  return sealRecord({
    ...common,
    kind: "exhibit",
    domainId: exhibit.id,
    requiresRevalidation: true,
    title: exhibit.title.slice(0, 300),
    summary:
      `${exhibit.format}. ${exhibit.question}\n${exhibit.now}\n${exhibit.learned}\n${exhibit.nextNeed}`.slice(
        0,
        5000,
      ),
    organization: null,
    location: null,
    startsOn: null,
    expiresOn: null,
    url: exhibit.url,
    actionUrl: url(exhibit.askUrl ?? exhibit.demoUrl),
    evidence: [
      {
        sourceId: `exhibit:${exhibit.id}`,
        name: "Exhibit publisher",
        url: exhibit.url,
        observedAt: timestamp(exhibit.approvedAt),
        state: "declared",
      },
    ],
    relations: [],
  });
}
function fromOutput(
  output: NonNullable<Awaited<ReturnType<typeof getPublicOutput>>>,
): IntelligenceRecord {
  return sealRecord({
    ...common,
    kind: "output",
    domainId: output.id,
    requiresRevalidation: true,
    title: output.title.slice(0, 300),
    summary: output.result.slice(0, 5000),
    organization: null,
    location: null,
    startsOn: output.qualifiedOn,
    expiresOn: null,
    url: output.url,
    actionUrl: url(output.artifactUrl),
    evidence: [
      {
        sourceId: `output:${output.id}`,
        name: "Output publisher (self-attested)",
        url: output.url,
        observedAt: timestamp(output.approvedAt),
        state: "declared",
      },
    ],
    relations: [],
  });
}
function fromSpace(space: PublicSpaceProjection): IntelligenceRecord | null {
  if (
    space.lifecycle === "draft" ||
    space.lifecycle === "closed" ||
    space.lifecycle === "paused"
  ) {
    return null;
  }
  const details = url(space.links.detail);
  const evidence = space.sources
    .flatMap((source) => {
      const sourceUrl = url(source.canonicalUrl);
      return sourceUrl
        ? [
            {
              sourceId: source.id,
              name: source.ownerName.slice(0, 240),
              url: sourceUrl,
              observedAt: timestamp(source.observedAt),
              state: "declared" as const,
            },
          ]
        : [];
    })
    .slice(0, 12);
  if (!details || !evidence.length) {
    return null;
  }
  return sealRecord({
    ...common,
    kind: "space",
    domainId: space.id,
    requiresRevalidation: true,
    title: space.displayName.slice(0, 300),
    summary:
      `${space.authoredDescription ?? ""}\n${space.publicAccessSummary ?? ""}\n${space.publicCapabilities.map((item) => item.name).join("; ")}`.slice(
        0,
        5000,
      ),
    organization: space.operatorOrganizations
      .map((organization) => organization.name)
      .join(", ")
      .slice(0, 240),
    location: (space.place.address ?? space.place.label).slice(0, 300),
    startsOn: null,
    expiresOn: null,
    url: details,
    actionUrl: url(space.links.request),
    evidence,
    relations: [
      {
        predicate: "located_at",
        targetId: space.placeId,
        evidenceUrl: details,
      },
    ],
  });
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
  listAsks?: typeof listPublicAsks;
  getAsk?: typeof getPublicAsk;
  listExhibits?: typeof listPublicExhibits;
  getExhibit?: typeof getPublicExhibit;
  listOutputs?: typeof listPublicOutputs;
  getOutput?: typeof getPublicOutput;
  listSpaces?: typeof listPublicSpaceProjections;
  getSpace?: typeof resolvePublicSpaceProjection;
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
    listAsks: dependencies.listAsks ?? listPublicAsks,
    getAsk: dependencies.getAsk ?? getPublicAsk,
    listExhibits: dependencies.listExhibits ?? listPublicExhibits,
    getExhibit: dependencies.getExhibit ?? getPublicExhibit,
    listOutputs: dependencies.listOutputs ?? listPublicOutputs,
    getOutput: dependencies.getOutput ?? getPublicOutput,
    listSpaces: dependencies.listSpaces ?? listPublicSpaceProjections,
    getSpace: dependencies.getSpace ?? resolvePublicSpaceProjection,
  };
  return {
    async read(now): Promise<Corpus> {
      const tasks = [
        {
          kind: "ask" as const,
          run: async () => {
            const page = await sources.listAsks(null);
            return {
              records: page.asks.flatMap((ask) => {
                const record = fromAsk(ask);
                return record ? [record] : [];
              }),
              partial: page.nextCursor !== null,
            };
          },
        },
        {
          kind: "exhibit" as const,
          run: async () => {
            const page = await sources.listExhibits(null);
            return {
              records: page.exhibits.map(fromExhibit),
              partial: page.nextCursor !== null,
            };
          },
        },
        {
          kind: "output" as const,
          run: async () => {
            const page = await sources.listOutputs(null);
            return {
              records: page.outputs.map(fromOutput),
              partial: page.nextCursor !== null,
            };
          },
        },
        {
          kind: "space" as const,
          run: async () => ({
            records: (
              await sources.listSpaces({ readDeadlineMs: 800 })
            ).flatMap((space) => {
              const record = fromSpace(space);
              return record ? [record] : [];
            }),
            partial: false,
          }),
        },
      ];
      const taskRecords: IntelligenceRecord[] = [];
      const taskCoverage: Coverage[] = [];
      // Snapshot reads and bounded source reads are independent, so they share one wait.
      const [jobs, events] = await Promise.all([
        sources.jobs(now),
        sources.events(calendarDay(now)),
        Promise.all(
          tasks.map(async (task) => {
            let timer: ReturnType<typeof setTimeout> | undefined;
            try {
              // A bounded public read degrades honestly rather than inventing an empty inventory.
              const result = await Promise.race([
                task.run(),
                new Promise<never>((_, reject) => {
                  timer = setTimeout(
                    () => reject(new Error("Source read deadline")),
                    2500,
                  );
                }),
              ]);
              taskRecords.push(...result.records);
              taskCoverage.push({
                kind: task.kind,
                status: result.partial ? "partial" : "available",
                count: result.records.length,
                detail: result.partial
                  ? "Only the first published page was searched; additional records are outside this candidate window."
                  : "Read through the source domain's current publication checks.",
              });
            } catch {
              taskCoverage.push({
                kind: task.kind,
                status: "unavailable",
                count: 0,
                detail:
                  "The source read failed or timed out. This does not mean no records exist.",
              });
            } finally {
              if (timer) {
                clearTimeout(timer);
              }
            }
          }),
        ),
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
      records.push(...taskRecords);
      coverage.push(...taskCoverage);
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
        case "ask": {
          const value = await sources.getAsk(record.domainId);
          return value ? fromAsk(value) : null;
        }
        case "exhibit": {
          const value = await sources.getExhibit(record.domainId);
          return value ? fromExhibit(value) : null;
        }
        case "output": {
          const value = await sources.getOutput(record.domainId);
          return value ? fromOutput(value) : null;
        }
        case "space": {
          const value = await sources.getSpace(record.domainId, {
            readDeadlineMs: 800,
          });
          return value ? fromSpace(value) : null;
        }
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
