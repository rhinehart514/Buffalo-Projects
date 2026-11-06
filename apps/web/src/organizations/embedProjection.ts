import "server-only";
import {
  findPublicOrganization,
  type OrganizationPublicRepository,
} from "./capabilities";

import type {
  EmbedProjectionRequest,
  PublicEmbedProjectionV1,
} from "@/embeds/contracts";
import {
  absoluteUrl,
  publicHttpsUrl,
  emptySections,
} from "@/embeds/projectionValues";

export async function organizationEmbedProjection(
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
