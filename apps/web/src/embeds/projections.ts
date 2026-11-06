import "server-only";
import type {
  EmbedProjectionRepository,
  EmbedProjectionRequest,
  PublicEmbedProjectionV1,
} from "./contracts";

import { cohortEmbedProjection } from "@/cohorts/embedProjection";
import {
  resolvePublicSpaceProjection,
  type PublicSpaceResolverDependencies,
} from "@/composition/publicSpaces";
import type { OrganizationPublicRepository } from "@/organizations/capabilities";
import { organizationEmbedProjection } from "@/organizations/embedProjection";
import { spaceEmbedProjection } from "@/spaces/embedProjection";
import { getSiteUrl } from "@/utils/env";

export class BuffaloEmbedProjectionRepository implements EmbedProjectionRepository {
  constructor(
    private readonly siteUrl = getSiteUrl(),
    private readonly publicSpaceDependencies?: PublicSpaceResolverDependencies,
    private readonly organizationRepository?: OrganizationPublicRepository,
  ) {}

  async getPublicProjection(
    request: EmbedProjectionRequest,
  ): Promise<PublicEmbedProjectionV1 | null> {
    const resolvers = {
      organization: () =>
        organizationEmbedProjection(
          request,
          this.siteUrl,
          this.organizationRepository,
        ),
      space: () =>
        spaceEmbedProjection(request, this.siteUrl, (idOrSlug) =>
          resolvePublicSpaceProjection(idOrSlug, this.publicSpaceDependencies),
        ),
      cohort: () => cohortEmbedProjection(request, this.siteUrl),
    };
    return resolvers[request.configuration.resourceType]();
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
