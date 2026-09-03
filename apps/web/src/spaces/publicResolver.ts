import "server-only";

import type { SpaceGrantV1, SpaceRecordV1 } from "./contracts";
import { compilePublicSpaceProjection } from "./projections";
import type {
  PublicSpaceProjection,
  SpacePlaceProjection,
} from "./projections";
import {
  getOperatorControlledSpaceProjections,
  getPublicSpaceProjectionBySlug,
  resolveSpacePlace,
} from "./publicIndex";
import { createSpaceRepository, type SpaceRepository } from "./repository";

import { PUBLIC_EVENTS } from "@/events/publicIndex";
import { findPublicOrganization } from "@/organizations/capabilities";
import type { OrganizationIdentity } from "@/publicData/identity";

export interface PublicSpaceResolverDependencies {
  readonly repository?: Pick<
    SpaceRepository,
    "get" | "getBySlug" | "list" | "listGrants"
  >;
  readonly resolvePlace?: (
    placeId: string,
  ) => Promise<SpacePlaceProjection | null> | SpacePlaceProjection | null;
  readonly resolveOrganization?: (
    organizationId: string,
  ) => Promise<OrganizationIdentity | null> | OrganizationIdentity | null;
}

/**
 * Resolve only Places already present in the reviewed identity layer or in a
 * published source-owned Event. A Space write cannot mint a Place by itself.
 */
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

function checkedInProjection(identifier: string): PublicSpaceProjection | null {
  return (
    getPublicSpaceProjectionBySlug(identifier) ??
    getOperatorControlledSpaceProjections().find(
      (space) => space.id === identifier,
    ) ??
    null
  );
}

/**
 * Resolve a public Space from spacesV2. The same publication assessment used
 * by writes is run again at read time, so revoked grants, missing operators,
 * drafts, and unsupported Places disappear without waiting for a deployment.
 */
export async function resolvePublicSpaceProjection(
  idOrSlug: string,
  dependencies: PublicSpaceResolverDependencies = {},
): Promise<PublicSpaceProjection | null> {
  const identifier = idOrSlug.trim();
  if (!identifier) {
    return null;
  }
  const repository = dependencies.repository ?? createSpaceRepository();

  let record: SpaceRecordV1 | null;
  try {
    record =
      (await repository.get(identifier)) ??
      (await repository.getBySlug(identifier));
  } catch {
    // Checked-in projections remain available during a Firestore outage.
    return checkedInProjection(identifier);
  }
  if (!record) {
    return checkedInProjection(identifier);
  }

  const place = await (
    dependencies.resolvePlace ?? resolveEvidenceBackedSpacePlace
  )(record.placeId);
  if (!place) {
    return null;
  }

  const resolveOrganization =
    dependencies.resolveOrganization ?? resolvePublicOperator;
  const organizations = new Map<string, OrganizationIdentity>();
  for (const organizationId of record.operatorOrganizationIds) {
    const organization = await resolveOrganization(organizationId);
    if (!organization || organization.id !== organizationId) {
      return null;
    }
    organizations.set(organization.id, organization);
  }

  let grants: readonly SpaceGrantV1[];
  try {
    grants = await repository.listGrants(record.id);
  } catch {
    return null;
  }

  return compilePublicSpaceProjection(record, {
    place,
    organizations,
    publication: {
      placeExists: true,
      grants,
    },
  });
}

/** List every persisted Space that still satisfies public policy at read time. */
export async function listPublicSpaceProjections(
  dependencies: PublicSpaceResolverDependencies = {},
): Promise<readonly PublicSpaceProjection[]> {
  const repository = dependencies.repository ?? createSpaceRepository();
  let records: readonly SpaceRecordV1[];
  try {
    records = await repository.list();
  } catch {
    return getOperatorControlledSpaceProjections();
  }
  const projections = await Promise.all(
    records.map((record) =>
      resolvePublicSpaceProjection(record.id, {
        ...dependencies,
        repository,
      }),
    ),
  );
  return projections.filter(
    (projection): projection is PublicSpaceProjection => projection !== null,
  );
}
