import "server-only";
import type {
  EmbedProjectionRepository,
  EmbedProjectionRequest,
  PublicEmbedProjectionV1,
} from "./contracts";

import type { OrganizationPublicRepository } from "@/organizations/capabilities";
import { organizationEmbedProjection } from "@/organizations/embedProjection";
import { getSiteUrl } from "@/utils/env";

export class BuffaloEmbedProjectionRepository implements EmbedProjectionRepository {
  constructor(
    private readonly siteUrl = getSiteUrl(),
    private readonly organizationRepository?: OrganizationPublicRepository,
  ) {}

  async getPublicProjection(
    request: EmbedProjectionRequest,
  ): Promise<PublicEmbedProjectionV1 | null> {
    return organizationEmbedProjection(
      request,
      this.siteUrl,
      this.organizationRepository,
    );
  }
}

export function createEmbedProjectionRepository(
  siteUrl = getSiteUrl(),
  organizationRepository?: OrganizationPublicRepository,
): EmbedProjectionRepository {
  return new BuffaloEmbedProjectionRepository(siteUrl, organizationRepository);
}
