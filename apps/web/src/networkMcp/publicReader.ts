import "server-only";

import { buffaloDateTime, localEventTimes } from "@/events/eventTiming";
import { calendarOccurrenceTiming } from "@/events/occurrence";
import {
  NETWORK_MCP_CONTRACT_VERSION,
  publicOrganizationSchema,
  type FindOrganizationInput,
  type FindOrganizationOutput,
  type ListOrganizationActivityInput,
  type OrganizationActivityOutput,
  type PublicOrganization,
} from "@/networkMcp/contracts";
import { type PublicNetworkMcpReader } from "@/networkMcp/readerContract";
import {
  findPublicOrganization,
  listPublicOrganizationProjections,
  type OrganizationPublicRepository,
} from "@/organizations/capabilities";
import type {
  OrganizationEventReferenceV1,
  OrganizationPublicProjectionV1,
} from "@/organizations/contracts";
import { BUFFALO_TIME_ZONE, todayIso } from "@/time/buffaloDate";

/**
 * The public MCP is a composition of the existing discovery tool and the
 * Organization read-only projections: each Organization with the Jobs and
 * Events its sources state. It never reads private Firestore records.
 */

const PUBLIC_MCP_SITE_URL = "https://buffaloprojects.com";

function absoluteUrl(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value, PUBLIC_MCP_SITE_URL);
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
  return (
    absoluteUrl(value) ?? new URL(fallback, PUBLIC_MCP_SITE_URL).toString()
  );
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
    name: source.ownerName.trim() || "Source owner",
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
        title: job.title,
        location: job.locationLabel,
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
        title: event.name,
        location: event.venueLabel ?? "Location not listed",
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
    label,
    latitude: null,
    longitude: null,
    sourceId: null,
  }));
  const generatedAt = requiredTimestamp(projection.generatedAt);
  const parsed = publicOrganizationSchema.safeParse({
    contractVersion: NETWORK_MCP_CONTRACT_VERSION,
    kind: "organization",
    id: networkId(organization.id, "organization"),
    slug: organization.slug,
    name: organization.displayName,
    summary: organization.authoredDescription,
    canonicalUrl: absoluteUrl(organization.canonicalWebsite),
    participationUrl: null,
    detailsUrl: requiredAbsoluteUrl(
      `/organizations/${organization.slug}`,
      `/organizations/${organization.slug}`,
    ),
    correctionUrl: absoluteUrl(projection.corrections.href),
    sources,
    freshness: {
      status: "current",
      observedAt: generatedAt,
      explanation:
        "Current source-backed Jobs and Events are projected without changing their source ownership.",
    },
    placements: locations,
    jobs,
    events,
  });
  return parsed.success ? parsed.data : null;
}

export function createPublicReader(
  options: {
    readonly organizationRepository?: OrganizationPublicRepository;
  } = {},
): PublicNetworkMcpReader {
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
          contractVersion: NETWORK_MCP_CONTRACT_VERSION,
          kind: "organization",
          id: organization.id,
          slug: organization.slug,
          name: organization.name,
          summary: organization.summary,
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
      return project(await getPublicOrganizationProjection(idOrSlug));
    },
    async listOrganizationActivity(input: ListOrganizationActivityInput) {
      const organization = project(
        await getPublicOrganizationProjection(input.organizationId),
      );
      const include = new Set(input.include);
      const result: OrganizationActivityOutput = {
        contractVersion: NETWORK_MCP_CONTRACT_VERSION,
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
  } satisfies PublicNetworkMcpReader;
}
