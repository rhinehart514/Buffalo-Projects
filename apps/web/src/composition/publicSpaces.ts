import { getPublicEvents } from "@/events/publicIndex";
import {
  findPublicOrganization,
  type OrganizationPublicRepository,
} from "@/organizations/capabilities";
import { createPublicOrganizationRepository } from "@/organizations/publicSnapshot";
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
  const observed = getPublicEvents().find(
    (event) => event.place?.id === identifier,
  )?.place;
  return observed ? { ...observed } : null;
}

async function resolvePublicOperator(
  organizationId: string,
  repository?: OrganizationPublicRepository,
): Promise<OrganizationIdentity | null> {
  try {
    const result = await findPublicOrganization(
      { idOrSlug: organizationId },
      repository,
    );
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
  // One Organization repository per read shares the cached snapshot across
  // every operator lookup instead of rebuilding it per Organization.
  const organizationRepository =
    dependencies.organizationRepository ?? createPublicOrganizationRepository();
  return {
    resolvePlace: resolveEvidenceBackedSpacePlace,
    resolveOrganization: (organizationId) =>
      resolvePublicOperator(organizationId, organizationRepository),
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

/** The same published operator links accompany public pages and owner previews. */
export async function listOrganizationPublicSpaceLinks(organizationId: string) {
  try {
    const spaces = await listPublicSpaceProjections({ readDeadlineMs: 500 });
    return spaces
      .filter((space) => space.operatorOrganizationIds.includes(organizationId))
      .map((space) => ({
        displayName: space.displayName,
        href: space.links.detail,
        placeLabel: space.place.address
          ? `${space.place.label}, ${space.place.address}`
          : space.place.label,
        summary: space.authoredDescription ?? space.publicAccessSummary,
      }));
  } catch {
    return [];
  }
}
