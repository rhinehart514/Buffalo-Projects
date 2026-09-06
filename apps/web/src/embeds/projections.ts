import "server-only";

import type {
  EmbedProjectionRepository,
  EmbedProjectionRequest,
  PublicEmbedProjectionV1,
} from "./contracts";

import { getPublicCohortProjection } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import {
  resolvePublicSpaceProjection,
  type PublicSpaceResolverDependencies,
} from "@/composition/publicSpaces";
import {
  findPublicOrganization,
  type OrganizationPublicRepository,
} from "@/organizations/capabilities";
import { getSiteUrl } from "@/utils/env";

function absoluteUrl(value: string, siteUrl: string): string {
  return new URL(value, `${siteUrl}/`).toString();
}

function publicHttpsUrl(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

function emptySections(): PublicEmbedProjectionV1["sections"] {
  return {
    identity: null,
    activity: null,
    availability: null,
    participation: null,
    cohort: null,
  };
}

async function organizationProjection(
  request: EmbedProjectionRequest,
  siteUrl: string,
  repository?: OrganizationPublicRepository,
): Promise<PublicEmbedProjectionV1 | null> {
  const result = await findPublicOrganization(
    { idOrSlug: request.configuration.resourceId },
    repository,
  );
  if (!result.found) {
    return null;
  }
  const value = result.projection;
  const identityLinks: { label: string; href: string }[] = [];
  const seenLinks = new Set<string>();
  const addIdentityLink = (label: string, href: string): void => {
    const publicHref = publicHttpsUrl(href);
    if (!publicHref) {
      return;
    }
    const dedupeKey = new URL(publicHref).toString();
    if (seenLinks.has(dedupeKey)) {
      return;
    }
    seenLinks.add(dedupeKey);
    identityLinks.push({ label, href: publicHref });
  };
  if (value.organization.canonicalWebsite) {
    addIdentityLink("Website", value.organization.canonicalWebsite);
  }
  for (const link of value.organization.authoredLinks) {
    addIdentityLink(link.label, link.url);
  }
  return {
    schemaVersion: 1,
    projectionVersion: "organization.v1",
    resourceType: "organization",
    resourceId: value.organization.id,
    revision: value.organization.revision,
    title: value.organization.displayName,
    sections: {
      ...emptySections(),
      identity: {
        description: value.organization.authoredDescription,
        links: identityLinks,
      },
      activity: {
        jobs: value.jobs.slice(0, 24).map((job) => ({
          kind: "job" as const,
          title: job.title,
          href: absoluteUrl(job.href, siteUrl),
          summary: job.locationLabel,
          dateLabel: null,
          sourceLabel: job.sourceId,
        })),
        events: value.events.slice(0, 24).map((event) => ({
          kind: "event" as const,
          title: event.name,
          href: absoluteUrl(event.href, siteUrl),
          summary: event.venueLabel,
          dateLabel: event.occurrenceDates[0] ?? null,
          sourceLabel: event.sourceId,
        })),
      },
    },
    canonicalUrl: absoluteUrl(
      `/organizations/${value.organization.slug}`,
      siteUrl,
    ),
    correctionUrl: absoluteUrl(value.corrections.href, siteUrl),
    attribution: {
      label: "Source-backed activity via Buffalo Projects",
      href: siteUrl,
      freshnessLabel: `Compiled ${value.generatedAt}`,
    },
    generatedAt: value.generatedAt,
  };
}

async function spaceProjection(
  request: EmbedProjectionRequest,
  siteUrl: string,
  dependencies?: PublicSpaceResolverDependencies,
): Promise<PublicEmbedProjectionV1 | null> {
  const value = await resolvePublicSpaceProjection(
    request.configuration.resourceId,
    dependencies,
  );
  if (!value) {
    return null;
  }
  const canonicalWebsite = publicHttpsUrl(value.canonicalWebsite);
  return {
    schemaVersion: 1,
    projectionVersion: "space.v1",
    resourceType: "space",
    resourceId: value.id,
    revision: value.revision,
    title: value.displayName,
    sections: {
      ...emptySections(),
      identity: {
        description: value.authoredDescription,
        links: canonicalWebsite
          ? [
              {
                label: `Visit ${value.displayName} website`,
                href: canonicalWebsite,
              },
            ]
          : [],
      },
      availability: value.publicAvailability
        ? {
            summary: value.publicAvailability.summary,
            nextAvailableLabel:
              value.publicAvailability.windows?.[0]?.label ?? null,
            updatedAt: value.updatedAt,
          }
        : null,
      participation:
        value.links.request && value.cohortRequests !== "closed"
          ? {
              label: "Request this Space",
              description: value.publicAccessSummary,
              href: absoluteUrl(value.links.request, siteUrl),
            }
          : null,
    },
    canonicalUrl: absoluteUrl(value.links.detail, siteUrl),
    correctionUrl: absoluteUrl(
      value.links.correction ?? `/spaces/${value.slug}`,
      siteUrl,
    ),
    attribution: {
      label: "Operator-authored Space record via Buffalo Projects",
      href: siteUrl,
      freshnessLabel: `Updated ${value.updatedAt}`,
    },
    generatedAt: new Date().toISOString(),
  };
}

async function cohortProjection(
  request: EmbedProjectionRequest,
  siteUrl: string,
): Promise<PublicEmbedProjectionV1 | null> {
  const value = await getPublicCohortProjection(
    createFirestoreCohortRepository(),
    request.configuration.resourceId,
  );
  if (!value) {
    return null;
  }
  return {
    schemaVersion: 1,
    projectionVersion: "cohort.v1",
    resourceType: "cohort",
    resourceId: value.id,
    revision: value.revision,
    title: value.name,
    sections: {
      ...emptySections(),
      cohort: {
        summary: value.purpose ?? "This Cohort has chosen to share a summary.",
        invitationHref: null,
        invitationLabel: null,
      },
    },
    canonicalUrl: absoluteUrl(`/cohorts/${value.slug ?? value.id}`, siteUrl),
    correctionUrl: absoluteUrl(`/cohorts/${value.slug ?? value.id}`, siteUrl),
    attribution: {
      label: "Cohort-authored public summary via Buffalo Projects",
      href: siteUrl,
      freshnessLabel: null,
    },
    generatedAt: value.generatedAt,
  };
}

export class BuffaloEmbedProjectionRepository implements EmbedProjectionRepository {
  constructor(
    private readonly siteUrl = getSiteUrl(),
    private readonly publicSpaceDependencies?: PublicSpaceResolverDependencies,
    private readonly organizationRepository?: OrganizationPublicRepository,
  ) {}

  async getPublicProjection(
    request: EmbedProjectionRequest,
  ): Promise<PublicEmbedProjectionV1 | null> {
    switch (request.configuration.resourceType) {
      case "organization":
        return organizationProjection(
          request,
          this.siteUrl,
          this.organizationRepository,
        );
      case "space":
        return spaceProjection(
          request,
          this.siteUrl,
          this.publicSpaceDependencies,
        );
      case "cohort":
        return cohortProjection(request, this.siteUrl);
    }
  }
}

export function createEmbedProjectionRepository(
  siteUrl = getSiteUrl(),
  publicSpaceDependencies?: PublicSpaceResolverDependencies,
  organizationRepository?: OrganizationPublicRepository,
): EmbedProjectionRepository {
  return new BuffaloEmbedProjectionRepository(
    siteUrl,
    publicSpaceDependencies,
    organizationRepository,
  );
}
