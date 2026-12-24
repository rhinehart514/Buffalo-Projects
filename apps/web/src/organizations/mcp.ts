import "server-only";

import { cappedLimit, ORGANIZATION_DESCRIPTION_LIMIT } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  findPublicOrganization,
  listPublicOrganizationProjections,
  type OrganizationPublicRepository,
} from "./capabilities";
import type { OrganizationPageReads } from "./pageReads";

import { buffaloDateTime, localEventTimes } from "@/events/eventTiming";
import { calendarOccurrenceTiming } from "@/events/occurrence";
import { postedEventId } from "@/events/organizationRecord";
import { readEventContext } from "@/events/readContext";
import { postedJobPath } from "@/jobs/jobSlugs";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { eventPath, organizationPath } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import type {
  OrganizationEventReferenceV1,
  OrganizationPublicProjectionV1,
} from "@/organizationRecord/contracts";
import { offeringKindLabels } from "@/organizationRecord/offeringContracts";
import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";

/**
 * The public MCP's Organization reads: each Organization with the Jobs and
 * Events its sources state, projected from the read-only Organization
 * projections. It never reads private Firestore records.
 */

/** The versioned wire boundary for the public Organization MCP reads. */
const ORGANIZATION_MCP_CONTRACT_VERSION = "2.0.0" as const;

/** How much of a description a search result carries; get_organization has it all. */
const CARD_SUMMARY_LIMIT = 1000;
/** A title, a place or a name, as sources write them. */
const LABEL_LIMIT = 240;
const SOURCE_NAME_LIMIT = 200;
/** Placements, sources and offerings, then Jobs, Events and open roles, one Organization's answer lists. */
const REFERENCE_LIMIT = 100;
const ACTIVITY_LIMIT = 500;

/**
 * Text cut to what the answer allows. The answer's schema refuses anything
 * longer, and one long line would take the whole Organization out with it.
 */
function shown(text: string, limit: number): string {
  const clean = text.trim();
  return clean.length > limit
    ? `${clean.slice(0, limit - 1).trimEnd()}…`
    : clean;
}

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9:_./-]{0,199}$/u;
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/u;

/** IDs are opaque to the MCP. Their shape prevents path and URI injection. */
const networkIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(ID_PATTERN, "Invalid network resource identifier")
  .describe("An opaque Organization, Job, Event, or source ID.");

const networkSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(120)
  .regex(SLUG_PATTERN, "Invalid network slug");

const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//iu.test(value), {
    message: "URL must use http or https",
  });

const timestampSchema = z.string().datetime({ offset: true });

const publicSourceSchema = z
  .object({
    id: networkIdSchema,
    name: z.string().trim().min(1).max(SOURCE_NAME_LIMIT),
    url: httpUrlSchema.nullable(),
    correctionUrl: httpUrlSchema.nullable(),
    observedAt: timestampSchema.nullable(),
    freshness: z.enum(["current", "stale", "failed", "unknown"]),
  })
  .strict();

const publicFreshnessSchema = z
  .object({
    status: z.enum(["current", "stale", "failed", "unknown"]),
    observedAt: timestampSchema.nullable(),
    explanation: z.string().trim().min(1).max(500),
  })
  .strict();

const publicPlacementSchema = z
  .object({
    id: networkIdSchema,
    label: z.string().trim().min(1).max(LABEL_LIMIT),
    latitude: z.number().gte(-90).lte(90).nullable(),
    longitude: z.number().gte(-180).lte(180).nullable(),
    sourceId: networkIdSchema.nullable(),
  })
  .strict();

const publicJobSummarySchema = z
  .object({
    id: networkIdSchema,
    title: z.string().trim().min(1).max(LABEL_LIMIT),
    location: z.string().trim().max(LABEL_LIMIT),
    detailsUrl: httpUrlSchema,
    source: publicSourceSchema,
    updatedAt: timestampSchema.nullable(),
  })
  .strict();

const publicEventSummarySchema = z
  .object({
    id: networkIdSchema,
    title: z.string().trim().min(1).max(LABEL_LIMIT),
    location: z.string().trim().max(LABEL_LIMIT),
    startsAt: timestampSchema
      .nullable()
      .describe(
        "The next occurrence as an instant with Buffalo's offset; local midnight when the host stated no time. start says which.",
      ),
    start: z
      .string()
      .nullable()
      .optional()
      .describe(
        "Local start: ISO 8601 with offset when the host stated a time, else the date alone.",
      ),
    end: z
      .string()
      .nullable()
      .optional()
      .describe("Local end, only when the host stated one."),
    timeZone: z.literal("America/New_York").optional(),
    detailsUrl: httpUrlSchema,
    source: publicSourceSchema,
  })
  .strict();

const publicOfferingSchema = z
  .object({
    id: z.string().min(1).max(200),
    kind: z.enum([
      "job",
      "event",
      "program",
      "space",
      "equipment",
      "volunteer",
      "project",
    ]),
    kindLabel: z
      .string()
      .describe(
        "The kind in the page's words, such as Program or Volunteering.",
      ),
    title: z.string(),
    description: z.string(),
    audience: z
      .string()
      .describe(
        "Who it is for, in the Organization's words; empty when unstated.",
      ),
    action: z
      .string()
      .describe(
        "What a person does there: Apply, Register, Visit, Inquire or Volunteer.",
      ),
    url: httpUrlSchema
      .nullable()
      .describe(
        "Where the Organization says to act; null on an older event hosted on Buffalo Projects.",
      ),
    detailsUrl: httpUrlSchema.describe(
      "The link the page gives: a counted redirect to `url`, or the event's own page.",
    ),
    deadline: timestampSchema.nullable(),
  })
  .strict();

const publicOpenRolesSchema = z
  .object({
    asOf: timestampSchema
      .nullable()
      .describe(
        "The newest read of the employer's sources; null without a job history.",
      ),
    historyStart: timestampSchema
      .nullable()
      .describe("The first read on record: ages before it are floors."),
    closedMedian: z
      .object({
        days: z.number().int().nonnegative(),
        postings: z.number().int().nonnegative(),
      })
      .strict()
      .nullable()
      .describe(
        "Median days this employer's closed postings stayed up, and how many closed postings that counts.",
      ),
    roles: z
      .array(
        z
          .object({
            id: z.string(),
            jobId: z.string().describe("Pass to get_job for the full posting."),
            title: z.string(),
            place: z.string(),
            detailsUrl: httpUrlSchema,
            days: z
              .number()
              .int()
              .nonnegative()
              .nullable()
              .describe("Whole days the current listing has been up."),
            floor: z
              .boolean()
              .describe(
                "True when it was already up at the first read, so `days` is a minimum.",
              ),
            returns: z
              .number()
              .int()
              .nonnegative()
              .describe("Times this posting came back after closing."),
            pay: z
              .string()
              .nullable()
              .describe("Pay as the employer posted it; null when it did not."),
            applyUrl: httpUrlSchema.nullable(),
            said: z
              .string()
              .nullable()
              .describe(
                'The employer\'s own dated word on the role while fresh: "Moog said Nov 10: still hiring."',
              ),
          })
          .strict(),
      )
      .max(ACTIVITY_LIMIT),
  })
  .strict();

const publicPulseSchema = z
  .object({
    lines: z
      .array(
        z
          .object({
            key: z.enum(["hiring", "hosting", "asking", "quiet"]),
            lead: z.string(),
            detail: z.string(),
            url: httpUrlSchema
              .nullable()
              .describe("The section of the page that lists the evidence."),
          })
          .strict(),
      )
      .max(4),
    checkedAgo: z
      .string()
      .nullable()
      .describe('How long ago a source was last read: "3 days ago".'),
    standsBehind: z
      .string()
      .describe(
        "Whether the Organization's team manages the page or only public listings stand behind it.",
      ),
  })
  .strict();

/** Public Organization data. The shape intentionally excludes grants, users, and drafts. */
const publicOrganizationSchema = z
  .object({
    contractVersion: z.literal(ORGANIZATION_MCP_CONTRACT_VERSION),
    kind: z.literal("organization"),
    id: networkIdSchema,
    slug: networkSlugSchema,
    name: z.string().trim().min(1).max(LABEL_LIMIT),
    summary: z.string().trim().max(ORGANIZATION_DESCRIPTION_LIMIT).nullable(),
    canonicalUrl: httpUrlSchema.nullable(),
    participationUrl: httpUrlSchema.nullable(),
    detailsUrl: httpUrlSchema,
    correctionUrl: httpUrlSchema.nullable(),
    sources: z.array(publicSourceSchema).max(REFERENCE_LIMIT),
    freshness: publicFreshnessSchema,
    placements: z.array(publicPlacementSchema).max(REFERENCE_LIMIT),
    jobs: z.array(publicJobSummarySchema).max(ACTIVITY_LIMIT),
    events: z.array(publicEventSummarySchema).max(ACTIVITY_LIMIT),
    offerings: z
      .array(publicOfferingSchema)
      .max(REFERENCE_LIMIT)
      .optional()
      .describe(
        "What the Organization published itself: programs, spaces, volunteer asks, project briefs. get_organization only.",
      ),
    openRoles: publicOpenRolesSchema
      .optional()
      .describe(
        "Its open roles as the page lists them: days up, returns, employer-posted pay and its own dated answers. get_organization only.",
      ),
    pulse: publicPulseSchema
      .optional()
      .describe(
        "The page's first lines: what it is doing now, each with its evidence. get_organization only.",
      ),
  })
  .strict();
type PublicOrganization = z.infer<typeof publicOrganizationSchema>;

const findOrganizationInputSchema = z
  .object({
    query: z
      .string()
      .trim()
      .max(240)
      .optional()
      .describe(
        'An organization name or words from it, such as "43North" or "Kaleida". Omit to browse every published Organization.',
      ),
    limit: cappedLimit(50, 10),
    cursor: z
      .string()
      .regex(/^\d{1,5}$/u, "Pass pagination.nextCursor from the previous page.")
      .optional()
      .describe(
        "pagination.nextCursor from the previous page; omit for the first.",
      ),
  })
  .strict();
type FindOrganizationInput = z.infer<typeof findOrganizationInputSchema>;

const getOrganizationInputSchema = z
  .object({
    idOrSlug: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .describe(
        "The id or slug find_organizations returned, or the last part of a buffaloprojects.com organization URL.",
      ),
    activity: z
      .boolean()
      .optional()
      .describe(
        "Adds `activity`, its current Jobs and Events as a short list.",
      ),
    include: z
      .array(z.enum(["jobs", "events"]))
      .min(1)
      .max(2)
      .default(["jobs", "events"])
      .describe(
        "Only with activity: which to list, jobs, events, or both (default).",
      ),
    limit: cappedLimit(100, 25).describe(
      "Only with activity: the most Jobs and the most Events to list.",
    ),
  })
  .strict();
type GetOrganizationInput = z.infer<typeof getOrganizationInputSchema>;
type ListOrganizationActivityInput = {
  readonly organizationId: string;
  readonly include: GetOrganizationInput["include"];
  readonly limit: number;
};

const publicOrganizationCardSchema = z
  .object({
    contractVersion: z.literal(ORGANIZATION_MCP_CONTRACT_VERSION),
    kind: z.literal("organization"),
    id: networkIdSchema,
    slug: networkSlugSchema,
    name: z.string().trim().min(1).max(LABEL_LIMIT),
    summary: z.string().trim().max(CARD_SUMMARY_LIMIT).nullable(),
    canonicalUrl: httpUrlSchema.nullable(),
    detailsUrl: httpUrlSchema,
    correctionUrl: httpUrlSchema.nullable(),
    sourceCount: z.number().int().nonnegative(),
    freshness: publicFreshnessSchema,
  })
  .strict();

const findOrganizationOutputSchema = z
  .object({
    contractVersion: z.literal(ORGANIZATION_MCP_CONTRACT_VERSION),
    query: z.string(),
    results: z.array(publicOrganizationCardSchema).max(50),
    pagination: z
      .object({
        limit: z.number().int().min(1),
        nextCursor: z
          .string()
          .nullable()
          .describe("Pass as cursor for the next page; null on the last."),
      })
      .strict()
      .optional(),
    boundaries: z
      .object({
        sourceOwnership: z.string().trim().min(1).max(500),
        privacy: z.string().trim().min(1).max(500),
      })
      .strict(),
  })
  .strict();
type FindOrganizationOutput = z.infer<typeof findOrganizationOutputSchema>;

const organizationActivityOutputSchema = z
  .object({
    contractVersion: z.literal(ORGANIZATION_MCP_CONTRACT_VERSION),
    organizationId: networkIdSchema,
    jobs: z.array(publicJobSummarySchema).max(100),
    events: z.array(publicEventSummarySchema).max(100),
  })
  .strict();
type OrganizationActivityOutput = z.infer<
  typeof organizationActivityOutputSchema
>;

const getOrganizationOutputSchema = z
  .object({
    contractVersion: z.literal(ORGANIZATION_MCP_CONTRACT_VERSION),
    organization: publicOrganizationSchema.nullable(),
    activity: organizationActivityOutputSchema
      .optional()
      .describe("Only when asked with activity: true."),
  })
  .strict();
type GetOrganizationOutput = z.infer<typeof getOrganizationOutputSchema>;

/** What get_organization adds to the projection, in the page's own read. */
export type OrganizationPageReader = (
  projection: OrganizationPublicProjectionV1,
) => Promise<Pick<OrganizationPageReads, "offerings" | "openRoles" | "pulse">>;

/** The page's reads, loaded only when a get_organization call needs them. */
const readPageForMcp: OrganizationPageReader = async (projection) => {
  const { readOrganizationPageReads } = await import("./pageReads");
  const [jobs, events] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return readOrganizationPageReads(projection, { jobs, events });
};

function publicPageReads(
  organization: Pick<
    OrganizationPublicProjectionV1["organization"],
    "id" | "slug" | "displayName"
  >,
  reads: Awaited<ReturnType<OrganizationPageReader>>,
): Pick<PublicOrganization, "offerings" | "openRoles" | "pulse"> {
  const page = organizationPath(organization.slug);
  return {
    offerings: reads.offerings.slice(0, REFERENCE_LIMIT).map((offering) => ({
      id: offering.id,
      kind: offering.kind,
      kindLabel: offeringKindLabels[offering.kind],
      title: offering.title,
      description: offering.description,
      audience: offering.audience,
      action: offering.action,
      url: absoluteUrl(offering.url),
      detailsUrl: requiredAbsoluteUrl(
        offering.url
          ? `/api/organizations/${encodeURIComponent(organization.id)}/offerings/${offering.id}/go`
          : offering.kind === "job"
            ? postedJobPath(organization, offering)
            : eventPath(postedEventId(offering.id)),
        page,
      ),
      deadline: timestamp(offering.deadline),
    })),
    openRoles: {
      asOf: timestamp(reads.openRoles.asOf),
      historyStart: timestamp(reads.openRoles.historyStart),
      closedMedian: reads.openRoles.closedMedian,
      roles: reads.openRoles.roles.slice(0, ACTIVITY_LIMIT).map((role) => ({
        id: role.id,
        jobId: role.jobId,
        title: role.title,
        place: role.place,
        detailsUrl: requiredAbsoluteUrl(role.href, "/jobs"),
        days: role.days,
        floor: role.floor,
        returns: role.returns,
        pay: role.pay,
        applyUrl: absoluteUrl(role.applyHref),
        said: role.said,
      })),
    },
    pulse: {
      lines: reads.pulse.lines.map((line) => ({
        key: line.key,
        lead: line.lead,
        detail: line.detail,
        url: line.href
          ? requiredAbsoluteUrl(`${page}${line.href}`, page)
          : null,
      })),
      checkedAgo: reads.pulse.checked?.ago ?? null,
      standsBehind: reads.pulse.standsBehind,
    },
  };
}

/** Public projections are supplied by the owning domain modules. */
export interface PublicOrganizationMcpReader {
  findOrganizations(
    input: FindOrganizationInput,
  ): Promise<readonly FindOrganizationOutput["results"][number][]>;
  getOrganization(idOrSlug: string): Promise<PublicOrganization | null>;
  listOrganizationActivity(
    input: ListOrganizationActivityInput,
  ): Promise<OrganizationActivityOutput>;
}

function absoluteUrl(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value, PUBLIC_SITE_URL);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function requiredAbsoluteUrl(
  value: string | null | undefined,
  fallback: string,
): string {
  return absoluteUrl(value) ?? new URL(fallback, PUBLIC_SITE_URL).toString();
}

function timestamp(value: string | null | undefined): string | null {
  if (!value || !Number.isFinite(Date.parse(value))) {
    return null;
  }
  return new Date(value).toISOString();
}

function requiredTimestamp(value: string | null | undefined): string {
  return timestamp(value) ?? new Date(0).toISOString();
}

/** Normalize legacy source IDs before they cross the strict network schema. */
function networkId(value: string, fallback = "record"): string {
  const normalized = value
    .trim()
    .replace(/[^A-Za-z0-9:_./-]+/gu, "-")
    .replace(/-+/gu, "-")
    .replace(/^[^A-Za-z0-9]+/u, "")
    .slice(0, 200);
  return normalized || fallback;
}

function publicSource(
  source: OrganizationPublicProjectionV1["sources"][number],
) {
  const url = absoluteUrl(source.canonicalUrl);
  if (!url) {
    return null;
  }
  return {
    id: networkId(source.sourceId, "source"),
    name: shown(source.ownerName, SOURCE_NAME_LIMIT) || "Source owner",
    url,
    correctionUrl: null,
    observedAt: timestamp(source.observedAt),
    freshness: source.status === "failed" ? "failed" : "current",
  } as const;
}

function sourceForRecord(
  projection: OrganizationPublicProjectionV1,
  sourceId: string,
  sourceUrl: string | null,
) {
  const matching = projection.sources.find(
    (source) => source.sourceId === sourceId,
  );
  const projected = matching ? publicSource(matching) : null;
  if (projected) {
    return projected;
  }
  const url = absoluteUrl(sourceUrl);
  if (!url) {
    return null;
  }
  return {
    id: networkId(sourceId, "source"),
    name: "Source owner",
    url,
    correctionUrl: null,
    observedAt: null,
    freshness: "unknown",
  } as const;
}

function publicJobSummaries(projection: OrganizationPublicProjectionV1) {
  return projection.jobs.flatMap((job) => {
    const source = sourceForRecord(projection, job.sourceId, job.sourceUrl);
    if (!source) {
      return [];
    }
    return [
      {
        id: networkId(job.recordId, "job"),
        title: shown(job.title, LABEL_LIMIT),
        location: shown(job.locationLabel, LABEL_LIMIT),
        detailsUrl: requiredAbsoluteUrl(job.href, "/jobs"),
        source,
        updatedAt: timestamp(job.observedAt),
      },
    ];
  });
}

/**
 * The next occurrence in Buffalo local time. A bare date read as an instant
 * was midnight UTC, the evening before in Buffalo (12/10 protocol journey).
 */
export function organizationEventTimes(
  event: OrganizationEventReferenceV1,
  today: string,
) {
  const date =
    event.occurrenceDates.find((day) => day >= today) ??
    event.occurrenceDates[0] ??
    null;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/u.test(date)) {
    return { startsAt: timestamp(date), start: null, end: null };
  }
  const timing = event.dateOrCadence
    ? calendarOccurrenceTiming({ dateOrCadence: event.dateOrCadence }, date)
    : null;
  const local = timing
    ? localEventTimes(timing, event.dateOrCadence ?? "")
    : { start: date, end: null };
  return {
    startsAt: buffaloDateTime(
      timing?.startDate ?? date,
      timing?.startMinutes ?? 0,
    ),
    start: local.start,
    end: local.end,
  };
}

function publicEventSummaries(projection: OrganizationPublicProjectionV1) {
  const today = todayIso();
  return projection.events.flatMap((event) => {
    const source = sourceForRecord(projection, event.sourceId, event.sourceUrl);
    if (!source) {
      return [];
    }
    return [
      {
        id: networkId(event.recordId, "event"),
        title: shown(event.name, LABEL_LIMIT),
        location: shown(event.venueLabel ?? "Location not listed", LABEL_LIMIT),
        ...organizationEventTimes(event, today),
        timeZone: BUFFALO_TIME_ZONE,
        detailsUrl: requiredAbsoluteUrl(event.href, "/events"),
        source,
      },
    ];
  });
}

function publicOrganization(
  projection: OrganizationPublicProjectionV1,
): PublicOrganization | null {
  const organization = projection.organization;
  const sources = projection.sources.flatMap((source) => {
    const publicValue = publicSource(source);
    return publicValue ? [publicValue] : [];
  });
  const jobs = publicJobSummaries(projection);
  const events = publicEventSummaries(projection);
  const locations = projection.observedLocations.map((label, index) => ({
    id: networkId(`${organization.id}:location:${index + 1}`, "location"),
    label: shown(label, LABEL_LIMIT),
    latitude: null,
    longitude: null,
    sourceId: null,
  }));
  const generatedAt = requiredTimestamp(projection.generatedAt);
  const parsed = publicOrganizationSchema.safeParse({
    contractVersion: ORGANIZATION_MCP_CONTRACT_VERSION,
    kind: "organization",
    id: networkId(organization.id, "organization"),
    slug: organization.slug,
    name: shown(organization.displayName, LABEL_LIMIT),
    summary: organization.authoredDescription,
    canonicalUrl: absoluteUrl(organization.canonicalWebsite),
    participationUrl: null,
    detailsUrl: requiredAbsoluteUrl(
      organizationPath(organization.slug),
      organizationPath(organization.slug),
    ),
    correctionUrl: absoluteUrl(projection.corrections.href),
    sources: sources.slice(0, REFERENCE_LIMIT),
    freshness: {
      status: "current",
      observedAt: generatedAt,
      explanation:
        "Current source-backed Jobs and Events are projected without changing their source ownership.",
    },
    placements: locations.slice(0, REFERENCE_LIMIT),
    jobs: jobs.slice(0, ACTIVITY_LIMIT),
    events: events.slice(0, ACTIVITY_LIMIT),
  });
  return parsed.success ? parsed.data : null;
}

function createOrganizationMcpReader(
  options: {
    readonly organizationRepository?: OrganizationPublicRepository;
    readonly readPage?: OrganizationPageReader;
  } = {},
): PublicOrganizationMcpReader {
  const readPage = options.readPage ?? readPageForMcp;
  let publicOrganizationsPromise:
    | Promise<readonly OrganizationPublicProjectionV1[]>
    | undefined;
  const getOrganizations = (): Promise<
    readonly OrganizationPublicProjectionV1[]
  > => {
    publicOrganizationsPromise ??= listPublicOrganizationProjections(
      options.organizationRepository,
    );
    return publicOrganizationsPromise;
  };

  const getPublicOrganizationProjection = async (
    idOrSlug: string,
  ): Promise<OrganizationPublicProjectionV1 | null> => {
    const result = await findPublicOrganization(
      { idOrSlug },
      options.organizationRepository,
    );
    return result.found ? result.projection : null;
  };

  const project = (
    projection: OrganizationPublicProjectionV1 | null,
  ): PublicOrganization | null =>
    projection ? publicOrganization(projection) : null;

  return {
    async findOrganizations(input: FindOrganizationInput) {
      const query = (input.query ?? "").trim().toLocaleLowerCase();
      const projections = await getOrganizations();
      const results: FindOrganizationOutput["results"] = [];
      for (const projection of projections) {
        const record = projection.organization;
        const haystack = [
          record.displayName,
          ...record.aliases,
          record.authoredDescription ?? "",
          record.canonicalWebsite ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase();
        if (!haystack.includes(query)) {
          continue;
        }
        const organization = project(projection);
        if (!organization) {
          continue;
        }
        results.push({
          contractVersion: ORGANIZATION_MCP_CONTRACT_VERSION,
          kind: "organization",
          id: organization.id,
          slug: organization.slug,
          name: organization.name,
          summary:
            organization.summary &&
            shown(organization.summary, CARD_SUMMARY_LIMIT),
          canonicalUrl: organization.canonicalUrl,
          detailsUrl: organization.detailsUrl,
          correctionUrl: organization.correctionUrl,
          sourceCount: organization.sources.length,
          freshness: organization.freshness,
        });
        if (results.length >= input.limit) {
          break;
        }
      }
      return results;
    },
    async getOrganization(idOrSlug: string) {
      const projection = await getPublicOrganizationProjection(idOrSlug);
      const organization = project(projection);
      if (!projection || !organization) {
        return organization;
      }
      // The page's own reads are additive: without them the record still answers.
      let reads: Awaited<ReturnType<OrganizationPageReader>> | null = null;
      try {
        reads = await readPage(projection);
      } catch (error) {
        console.error("[organizations] page reads unavailable to MCP", error);
      }
      if (!reads) {
        return organization;
      }
      const extended = publicOrganizationSchema.safeParse({
        ...organization,
        ...publicPageReads(projection.organization, reads),
      });
      return extended.success ? extended.data : organization;
    },
    async listOrganizationActivity(input: ListOrganizationActivityInput) {
      const organization = project(
        await getPublicOrganizationProjection(input.organizationId),
      );
      const include = new Set(input.include);
      const result: OrganizationActivityOutput = {
        contractVersion: ORGANIZATION_MCP_CONTRACT_VERSION,
        organizationId: input.organizationId,
        jobs: include.has("jobs")
          ? (organization?.jobs.slice(0, input.limit) ?? [])
          : [],
        events: include.has("events")
          ? (organization?.events.slice(0, input.limit) ?? [])
          : [],
      };
      return result;
    },
  } satisfies PublicOrganizationMcpReader;
}

function organizationResourceContents(uri: URL, value: PublicOrganization) {
  const parsed = publicOrganizationSchema.parse(value);
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(parsed),
      },
    ],
  };
}

/**
 * The data goes in the text block too: clients that read only text got one
 * sentence and nothing to act on (12/10 protocol journey).
 */
function publicTextResult<T extends object>(output: T) {
  return {
    structuredContent: output,
    content: [{ type: "text" as const, text: JSON.stringify(output) }],
  };
}

function publicResourceId(
  variables: Record<string, string | string[]>,
): string {
  const value = z.string().min(1).safeParse(variables["id"]);
  if (!value.success) {
    throw new Error("Resource identifier is required");
  }
  try {
    return decodeURIComponent(value.data);
  } catch {
    throw new Error("Invalid resource identifier");
  }
}

const COMPLETION_LIMIT = 10;

/**
 * Completion values for a `{id}` template variable: slugs of published
 * records whose name matches what the agent has typed so far. Agents then
 * read a real record instead of guessing an identifier.
 */
function completePublished(
  search: (query: string) => Promise<readonly { slug: string }[]>,
) {
  return async (value: string): Promise<string[]> => {
    const query = value.trim().slice(0, 240);
    if (query.length === 0) {
      return [];
    }
    try {
      const results = await search(query);
      return [...new Set(results.map((result) => result.slug))].slice(
        0,
        COMPLETION_LIMIT,
      );
    } catch {
      return [];
    }
  };
}

export interface OrganizationMcpOptions {
  readonly organizationRepository?: OrganizationPublicRepository;
  /** Tests pass a fake; production projects the Organization repository. */
  readonly publicReader?: PublicOrganizationMcpReader;
  /** What get_organization adds from the page's reads; tests pass a fake. */
  readonly readOrganizationPage?: OrganizationPageReader;
}

/**
 * Register the Organization reads on the public server: find_organizations,
 * get_organization (with its activity) and the
 * buffalo://organizations/{id} resource template.
 */
export function registerOrganizationMcpTools(
  server: McpServer,
  options: OrganizationMcpOptions = {},
): void {
  const publicReader =
    options.publicReader ??
    createOrganizationMcpReader({
      organizationRepository: options.organizationRepository,
      readPage: options.readOrganizationPage,
    });
  server.registerTool(
    "find_organizations",
    {
      title: "Find Organizations",
      description:
        "Find source-backed Buffalo and WNY Organizations by name, alias, description or website, or omit query to browse them all a page at a time. Read-only.",
      inputSchema: findOrganizationInputSchema,
      outputSchema: findOrganizationOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input: FindOrganizationInput) => {
      const parsed = findOrganizationInputSchema.parse(input);
      const offset = Number(parsed.cursor ?? "0");
      const found = await publicReader.findOrganizations({
        ...parsed,
        limit: offset + parsed.limit + 1,
      });
      const results = found.slice(offset, offset + parsed.limit);
      const output: FindOrganizationOutput = findOrganizationOutputSchema.parse(
        {
          contractVersion: ORGANIZATION_MCP_CONTRACT_VERSION,
          query: parsed.query ?? "",
          results,
          pagination: {
            limit: parsed.limit,
            nextCursor:
              found.length > offset + parsed.limit
                ? String(offset + parsed.limit)
                : null,
          },
          boundaries: {
            sourceOwnership:
              "Sources retain authority over their Jobs, Events, rules, and decisions.",
            privacy:
              "This read does not create, save, or publish private work.",
          },
        },
      );
      return publicTextResult(output);
    },
  );

  server.registerTool(
    "get_organization",
    {
      title: "Get an Organization",
      description:
        "Get one public Organization with its sources and the current Jobs and Events those sources state, plus what its page shows: the offerings it published, its open roles with days up and employer-posted pay, and the pulse lines on top. With activity true, also its current Jobs and Events as a short list.",
      inputSchema: getOrganizationInputSchema,
      outputSchema: getOrganizationOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input: GetOrganizationInput) => {
      const parsed = getOrganizationInputSchema.parse(input);
      const organization = await publicReader.getOrganization(parsed.idOrSlug);
      const output: GetOrganizationOutput = getOrganizationOutputSchema.parse({
        contractVersion: ORGANIZATION_MCP_CONTRACT_VERSION,
        organization,
        activity:
          parsed.activity && organization
            ? await publicReader.listOrganizationActivity({
                organizationId: organization.id,
                include: parsed.include,
                limit: parsed.limit,
              })
            : undefined,
      });
      return publicTextResult(output);
    },
  );

  server.registerResource(
    "organization",
    new ResourceTemplate("buffalo://organizations/{id}", {
      list: undefined,
      complete: {
        id: completePublished((query) =>
          publicReader.findOrganizations({ query, limit: COMPLETION_LIMIT }),
        ),
      },
    }),
    {
      title: "Public Organization",
      description: "A source-attributed public Organization projection.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const value = await publicReader.getOrganization(
        publicResourceId(variables),
      );
      if (!value) {
        throw new Error("Published Organization resource not found");
      }
      return organizationResourceContents(uri, value);
    },
  );
}
