import "server-only";

import {
  getPublicCohortProjection,
  listPublicCohortProjections,
} from "@/cohorts/capabilities";
import type { CohortPublicSummaryV1 } from "@/cohorts/projections";
import {
  createFirestoreCohortRepository,
  type CohortRepository,
} from "@/cohorts/repository";
import {
  listPublicSpaceProjections,
  resolvePublicSpaceProjection,
  type PublicSpaceResolverDependencies,
} from "@/composition/publicSpaces";
import {
  publicCohortSchema,
  publicOrganizationSchema,
  publicSpaceSchema,
  type FindOrganizationInput,
  type FindOrganizationOutput,
  type ListOrganizationActivityInput,
  type OrganizationActivityOutput,
  type PublicCohort,
  type PublicOrganization,
  type PublicSpace,
} from "@/networkMcp/contracts";
import { type PublicNetworkMcpReader } from "@/networkMcp/readerContract";
import {
  findPublicOrganization,
  listPublicOrganizationProjections,
  type OrganizationPublicRepository,
} from "@/organizations/capabilities";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import type { PublicSpaceProjection } from "@/spaces/projections";

/**
 * The public MCP is a composition of the existing discovery tool and the
 * network's read-only projections. It deliberately does not construct a
 * public reader from private Firestore records: Cohorts are queried through
 * their own publication gate and failures become an honest empty result.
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

function publicEventSummaries(projection: OrganizationPublicProjectionV1) {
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
        startsAt: timestamp(event.occurrenceDates[0]),
        detailsUrl: requiredAbsoluteUrl(event.href, "/events"),
        source,
      },
    ];
  });
}

function publicSpaceSummary(space: PublicSpaceProjection) {
  const status = space.lifecycle === "draft" ? "planned" : space.lifecycle;
  if (status === "closed") {
    return null;
  }
  return {
    id: networkId(space.id, "space"),
    slug: space.slug,
    name: space.displayName,
    status,
    detailsUrl: requiredAbsoluteUrl(
      space.links.detail,
      `/spaces/${space.slug}`,
    ),
  } as const;
}

function publicCohortSummary(
  cohort: CohortPublicSummaryV1,
): PublicCohort | null {
  // Organization activity cards require a stable public slug. A summary
  // without one remains addressable only inside the Cohort module until its
  // owner publishes a canonical URL.
  if (
    !cohort.slug ||
    cohort.lifecycle === "paused" ||
    cohort.lifecycle === "closed"
  ) {
    return null;
  }
  const parsed = publicCohortSchema.safeParse({
    contractVersion: "1.0.0",
    kind: "cohort",
    id: networkId(cohort.id, "cohort"),
    slug: cohort.slug,
    name: cohort.name,
    summary: cohort.purpose,
    status: cohort.lifecycle,
    visibility: "public_summary",
    // Public cohort summaries intentionally do not expose roster size.
    participantCount: null,
    detailsUrl: requiredAbsoluteUrl(
      cohort.slug ? `/cohorts/${cohort.slug}` : `/cohorts/${cohort.id}`,
      `/open-cohort`,
    ),
    // Cohorts do not have a public correction workflow. Route people back to
    // the owner-published summary instead of inventing a dead corrections URL.
    correctionUrl: absoluteUrl(
      cohort.slug ? `/cohorts/${cohort.slug}` : `/cohorts/${cohort.id}`,
    ),
    freshness: {
      status: "current",
      observedAt: timestamp(cohort.generatedAt),
      explanation: "Published from the Cohort's intentionally public summary.",
    },
  });
  return parsed.success ? parsed.data : null;
}

function publicOrganization(
  projection: OrganizationPublicProjectionV1,
  spaces: readonly PublicSpaceSummary[],
  cohorts: readonly PublicCohortSummary[],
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
    contractVersion: "1.0.0",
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
    spaces,
    cohorts,
  });
  return parsed.success ? parsed.data : null;
}

type PublicSpaceSummary =
  ReturnType<typeof publicSpaceSummary> extends infer T
    ? Exclude<T, null>
    : never;
type PublicCohortSummary =
  ReturnType<typeof publicCohortSummary> extends infer T
    ? Exclude<T, null>
    : never;
type PublishedPublicCohort = PublicCohort & {
  readonly convenerOrganizationId: string | null;
};

function stripCohortOwner(cohort: PublishedPublicCohort): PublicCohort {
  const { convenerOrganizationId: _convenerOrganizationId, ...publicValue } =
    cohort;
  return publicValue;
}

export function createPublicReader(
  options: {
    readonly cohortRepository?: CohortRepository;
    readonly publicSpaceDependencies?: PublicSpaceResolverDependencies;
    readonly organizationRepository?: OrganizationPublicRepository;
  } = {},
): PublicNetworkMcpReader {
  const cohortRepository =
    options.cohortRepository ?? createFirestoreCohortRepository();

  let publishedSpacesPromise:
    | Promise<readonly PublicSpaceProjection[]>
    | undefined;
  const getSpaces = (): Promise<readonly PublicSpaceProjection[]> => {
    publishedSpacesPromise ??= listPublicSpaceProjections(
      options.publicSpaceDependencies,
    );
    return publishedSpacesPromise;
  };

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

  let publishedCohortsPromise:
    | Promise<readonly PublishedPublicCohort[]>
    | undefined;
  const getPublishedCohorts = (): Promise<readonly PublishedPublicCohort[]> => {
    publishedCohortsPromise ??= (async () => {
      try {
        const projections = await listPublicCohortProjections(cohortRepository);
        return projections.flatMap((cohort) => {
          const summary = publicCohortSummary(cohort);
          return summary
            ? [
                {
                  ...summary,
                  convenerOrganizationId: cohort.convenerOrganizationId,
                },
              ]
            : [];
        });
      } catch {
        // Missing Firebase credentials or a failed read must not turn a public
        // request into a private-data error or a claim that a Cohort is public.
        return [];
      }
    })();
    return publishedCohortsPromise;
  };

  const getPublicSpace = async (
    idOrSlug: string,
  ): Promise<PublicSpace | null> => {
    const candidate = await resolvePublicSpaceProjection(
      idOrSlug,
      options.publicSpaceDependencies,
    );
    if (!candidate) {
      return null;
    }
    const summarySources = candidate.sources.flatMap((source) => {
      const url = absoluteUrl(source.canonicalUrl);
      if (!url) {
        return [];
      }
      return [
        {
          id: networkId(source.id, "source"),
          name: source.ownerName,
          url,
          correctionUrl: null,
          observedAt: timestamp(source.observedAt),
          freshness: "current" as const,
        },
      ];
    });
    const status =
      candidate.lifecycle === "draft" ? "planned" : candidate.lifecycle;
    if (status === "closed") {
      return null;
    }
    return publicSpaceSchema.parse({
      contractVersion: "1.0.0",
      kind: "space",
      id: networkId(candidate.id, "space"),
      slug: candidate.slug,
      name: candidate.displayName,
      status,
      operator: candidate.operatorOrganizations[0]
        ? {
            id: networkId(
              candidate.operatorOrganizations[0].id,
              "organization",
            ),
            name: candidate.operatorOrganizations[0].name,
          }
        : null,
      place: candidate.place
        ? {
            id: networkId(candidate.place.id, "place"),
            label: candidate.place.label,
            address: candidate.place.address ?? null,
          }
        : null,
      summary: candidate.authoredDescription,
      accessSummary: candidate.publicAccessSummary,
      capabilities: candidate.publicCapabilities.map(
        (capability) => capability.name,
      ),
      availability: candidate.publicAvailability
        ? [candidate.publicAvailability.summary]
        : [],
      policies: [],
      detailsUrl: requiredAbsoluteUrl(
        candidate.links.detail,
        `/spaces/${candidate.slug}`,
      ),
      requestUrl: absoluteUrl(candidate.links.request),
      correctionUrl: absoluteUrl(candidate.links.correction),
      sources: summarySources,
      freshness: {
        status: "current",
        observedAt: timestamp(candidate.updatedAt),
        explanation:
          "Operator-approved public Space facts are current as of the projection timestamp.",
      },
    });
  };

  const getPublicCohort = async (
    idOrSlug: string,
  ): Promise<PublicCohort | null> => {
    try {
      const projection = await getPublicCohortProjection(
        cohortRepository,
        idOrSlug,
      );
      return projection ? publicCohortSummary(projection) : null;
    } catch {
      return null;
    }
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

  const project = async (
    projection: OrganizationPublicProjectionV1 | null,
  ): Promise<PublicOrganization | null> => {
    if (!projection) {
      return null;
    }
    const [allSpaces, allCohorts] = await Promise.all([
      getSpaces(),
      getPublishedCohorts(),
    ]);
    const spaces = allSpaces.flatMap((space) => {
      if (!space.operatorOrganizationIds.includes(projection.organization.id)) {
        return [];
      }
      const summary = publicSpaceSummary(space);
      return summary ? [summary] : [];
    });
    const cohorts = allCohorts
      .filter(
        (cohort) =>
          cohort.convenerOrganizationId === projection.organization.id,
      )
      .map(stripCohortOwner);
    return publicOrganization(projection, spaces, cohorts);
  };

  return {
    async findOrganizations(input: FindOrganizationInput) {
      const query = input.query.trim().toLocaleLowerCase();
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
        const organization = await project(projection);
        if (!organization) {
          continue;
        }
        results.push({
          contractVersion: "1.0.0",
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
      const organization = await project(
        await getPublicOrganizationProjection(input.organizationId),
      );
      const include = new Set(input.include);
      const result: OrganizationActivityOutput = {
        contractVersion: "1.0.0",
        organizationId: input.organizationId,
        jobs: include.has("jobs")
          ? (organization?.jobs.slice(0, input.limit) ?? [])
          : [],
        events: include.has("events")
          ? (organization?.events.slice(0, input.limit) ?? [])
          : [],
        spaces: include.has("spaces")
          ? (organization?.spaces.slice(0, input.limit) ?? [])
          : [],
        cohorts: include.has("cohorts")
          ? (organization?.cohorts.slice(0, input.limit) ?? [])
          : [],
      };
      return result;
    },
    getSpace: getPublicSpace,
    async listPublicCohorts(input) {
      const query = input.query?.trim().toLocaleLowerCase();
      const cohorts = await getPublishedCohorts();
      return cohorts
        .filter((cohort) => {
          if (!query) {
            return true;
          }
          return `${cohort.name} ${cohort.summary ?? ""}`
            .toLocaleLowerCase()
            .includes(query);
        })
        .slice(0, input.limit)
        .map(stripCohortOwner);
    },
    getPublicCohort,
    async resolveCanonicalIdentity(input) {
      const value =
        input.kind === "organization"
          ? await project(await getPublicOrganizationProjection(input.idOrSlug))
          : input.kind === "space"
            ? await getPublicSpace(input.idOrSlug)
            : await getPublicCohort(input.idOrSlug);
      if (!value) {
        return { canonical: null, detailsUrl: null, correctionUrl: null };
      }
      return {
        canonical: { kind: input.kind, id: value.id },
        detailsUrl: value.detailsUrl,
        correctionUrl: value.correctionUrl,
      };
    },
  } satisfies PublicNetworkMcpReader;
}
