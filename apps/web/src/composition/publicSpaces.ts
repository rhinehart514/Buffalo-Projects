import { PUBLIC_EVENTS } from "@/events/publicIndex";
import { findPublicOrganization } from "@/organizations/capabilities";
import type { OrganizationIdentity } from "@/publicData/identity";
import type { SpacePlaceProjection } from "@/spaces/projections";
import { resolveSpacePlace } from "@/spaces/publicIndex";
import {
  listPublicSpaceProjections as listSpaceProjections,
  resolvePublicSpaceProjection as resolveSpaceProjection,
  type PublicSpaceResolverDependencies,
} from "@/spaces/publicResolver";

export type { PublicSpaceResolverDependencies } from "@/spaces/publicResolver";

/** A Space write cannot mint a Place without reviewed or observed evidence. */
export function resolveEvidenceBackedSpacePlace(
  placeId: string,
): SpacePlaceProjection | null {
  const identifier = placeId.trim();
  if (!identifier) {
    return null;
  }
  const reviewed = resolveSpacePlace(identifier);
  if (reviewed) {
    return reviewed;
  }
  const observed = PUBLIC_EVENTS.find(
    (event) => event.place?.id === identifier,
  )?.place;
  return observed ? { ...observed } : null;
}

async function resolvePublicOperator(
  organizationId: string,
): Promise<OrganizationIdentity | null> {
  try {
    const result = await findPublicOrganization({ idOrSlug: organizationId });
    if (!result.found) {
      return null;
    }
    return {
      id: result.projection.organization.id,
      name: result.projection.organization.displayName,
    };
  } catch {
    return null;
  }
}

function withPublicSources(
  dependencies: PublicSpaceResolverDependencies,
): PublicSpaceResolverDependencies {
  return {
    resolvePlace: resolveEvidenceBackedSpacePlace,
    resolveOrganization: resolvePublicOperator,
    ...dependencies,
  };
}

/** Resolve one published Space with its Place and operator evidence. */
export function resolvePublicSpaceProjection(
  idOrSlug: string,
  dependencies: PublicSpaceResolverDependencies = {},
) {
  return resolveSpaceProjection(idOrSlug, withPublicSources(dependencies));
}

/** Resolve all published Spaces through the same evidence adapters. */
export function listPublicSpaceProjections(
  dependencies: PublicSpaceResolverDependencies = {},
) {
  return listSpaceProjections(withPublicSources(dependencies));
}
