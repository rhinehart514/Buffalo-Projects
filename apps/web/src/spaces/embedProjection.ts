import "server-only";
import type { resolvePublicSpaceProjection } from "./publicResolver";

import type {
  EmbedProjectionRequest,
  PublicEmbedProjectionV1,
} from "@/embeds/contracts";
import {
  absoluteUrl,
  publicHttpsUrl,
  emptySections,
} from "@/embeds/projectionValues";

export async function spaceEmbedProjection(
  request: EmbedProjectionRequest,
  siteUrl: string,
  readSpace: (
    idOrSlug: string,
  ) => ReturnType<typeof resolvePublicSpaceProjection>,
): Promise<PublicEmbedProjectionV1 | null> {
  const value = await readSpace(request.configuration.resourceId);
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
