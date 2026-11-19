import {
  verifyNetworkSubject,
  type NetworkSubject,
} from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import {
  findPublicOrganization,
  type FindOrganizationResult,
} from "@/organizations/capabilities";
import { WORK_EMAIL_REVIEWER } from "@/organizations/claimDoor";
import type { ClaimOutcome } from "@/organizations/claimOutcomes";
import {
  createOrganizationClaimRequestStore,
  type OrganizationClaimRequestStore,
} from "@/organizations/claimRequests";
import { REPLY_LINK_REVIEWER } from "@/organizations/replyClaim";

export interface ClaimOutcomesDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly store: Pick<OrganizationClaimRequestStore, "listForSubject">;
  readonly findOrganization: (slug: string) => Promise<FindOrganizationResult>;
}

/**
 * GET /api/organizations/claims: every page the signed-in person asked to
 * keep, and what came of it, so nobody waits on a decision they can't see.
 */
export function createClaimOutcomesHandler(
  overrides: Partial<ClaimOutcomesDependencies> = {},
) {
  return async function read(request: Request): Promise<Response> {
    const deps: ClaimOutcomesDependencies = {
      authenticate: verifyNetworkSubject,
      store: createOrganizationClaimRequestStore(),
      findOrganization: (slug) => findPublicOrganization({ idOrSlug: slug }),
      ...overrides,
    };
    const subject = await deps.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Sign in first." }, 401);
    }
    const requests = await deps.store.listForSubject(subject.uid);
    const claims: ClaimOutcome[] = await Promise.all(
      requests.map(async (claim) => {
        const found = await deps
          .findOrganization(claim.organizationSlug)
          .catch(() => null);
        const name =
          found?.found && found.projection
            ? found.projection.organization.displayName
            : claim.organizationSlug;
        return {
          organizationName: name,
          pageHref: `/organizations/${encodeURIComponent(claim.organizationSlug)}`,
          status: claim.status,
          at: claim.reviewedAt ?? claim.createdAt,
          atOnce:
            claim.reviewedBy === WORK_EMAIL_REVIEWER ||
            claim.reviewedBy === REPLY_LINK_REVIEWER,
        };
      }),
    );
    return privateJson({ claims });
  };
}
