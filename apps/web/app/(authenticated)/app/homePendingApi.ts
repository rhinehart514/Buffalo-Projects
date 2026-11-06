import { z } from "zod";

import type { ManagedResource } from "@/components/workspace/ManagedResources";
import { clientRequest } from "@/lib/http/clientRequest";
import {
  briefMatchesResponseSchema,
  type BriefMatch,
} from "@/organizations/briefMatchContract";
import {
  engagementSchema,
  type ProjectEngagement,
} from "@/projectEngagements/contracts";
import type { ProjectWorkProject } from "@/queries/projectWorkContract";
import { type OwnerVouchLink } from "@/vouches/contracts";
import { ownerVouchApi } from "@/vouches/ownerVouchApi";

const engagementsResponseSchema = z.object({
  engagements: z.array(engagementSchema),
});
export interface HomePendingApi {
  listVouchLinks: () => Promise<readonly OwnerVouchLink[]>;
  listEngagements: (
    projects: readonly ProjectWorkProject[],
  ) => Promise<readonly ProjectEngagement[]>;
  listOrganizationEngagements: (
    organizations: readonly ManagedResource[],
  ) => Promise<readonly ProjectEngagement[]>;
  listBriefs: () => Promise<readonly BriefMatch[]>;
}

/** Re-read existing owner boundaries; Home never grants command authority. */
export const homePendingApi: HomePendingApi = {
  listVouchLinks: ownerVouchApi.listLinks,
  async listEngagements(projects) {
    const editable = projects.filter((project) => project.canEdit);
    const found = new Map<string, ProjectEngagement>();
    // Bound concurrent reads, including co-owned Projects in their canonical store.
    for (let offset = 0; offset < editable.length; offset += 8) {
      const batches = await Promise.all(
        editable.slice(offset, offset + 8).map(async (project) => {
          const query = new URLSearchParams({
            ownerId: project.ownerId,
            projectId: project.id,
          });
          const response = engagementsResponseSchema.parse(
            await clientRequest<unknown>(
              `/api/building/engagements?${query.toString()}`,
              { cache: "no-store" },
            ),
          );
          return response.engagements.filter(
            (engagement) =>
              engagement.ownerId === project.ownerId &&
              engagement.projectId === project.id,
          );
        }),
      );
      for (const batch of batches) {
        for (const engagement of batch) {
          found.set(engagement.id, engagement);
        }
      }
    }
    return [...found.values()];
  },
  async listOrganizationEngagements(resources) {
    const organizations = resources.filter(
      (resource) => resource.type === "organization" && resource.canManage,
    );
    const found = new Map<string, ProjectEngagement>();
    for (let offset = 0; offset < organizations.length; offset += 8) {
      const batches = await Promise.all(
        organizations.slice(offset, offset + 8).map(async (resource) => {
          const response = engagementsResponseSchema.parse(
            await clientRequest<unknown>(
              `/api/manage/organizations/${encodeURIComponent(resource.id)}/engagements`,
              { cache: "no-store" },
            ),
          );
          return response.engagements.filter(
            (engagement) => engagement.organizationId === resource.id,
          );
        }),
      );
      for (const batch of batches) {
        for (const engagement of batch) {
          found.set(engagement.id, engagement);
        }
      }
    }
    return [...found.values()];
  },
  async listBriefs() {
    return briefMatchesResponseSchema.parse(
      await clientRequest<unknown>("/api/builder/briefs", {
        cache: "no-store",
      }),
    ).matches;
  },
};

/** The builder can reply to a proposal or continue work sent back for changes. */
export function waitingOnBuilder(engagement: ProjectEngagement): string | null {
  if (
    engagement.state === "proposed" &&
    engagement.proposal.side === "organization"
  ) {
    return "Reply to their proposal";
  }
  if (
    engagement.state === "active" &&
    engagement.decision?.kind === "changes_requested"
  ) {
    return "Review requested changes";
  }
  return null;
}

export function waitingOnOrganization(
  engagement: ProjectEngagement,
): string | null {
  if (
    engagement.state === "proposed" &&
    engagement.proposal.side === "builder"
  ) {
    return "Reply to their proposal";
  }
  if (engagement.state === "delivered" && engagement.role === "requester") {
    return "Review delivered work";
  }
  return null;
}
