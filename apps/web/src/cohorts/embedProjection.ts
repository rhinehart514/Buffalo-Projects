import "server-only";
import { getPublicCohortProjection } from "@/cohorts/capabilities";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import type {
  EmbedProjectionRequest,
  PublicEmbedProjectionV1,
} from "@/embeds/contracts";
import { absoluteUrl, emptySections } from "@/embeds/projectionValues";

export async function cohortEmbedProjection(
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
