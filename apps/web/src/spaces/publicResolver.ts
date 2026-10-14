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
import { createPublicSpaceRepository } from "./publicSnapshot";
import type { SpaceRepository } from "./repository";

import { boundedRead } from "@/lib/boundedRead";
import {
  findPublicOrganization,
  type OrganizationPublicRepository,
} from "@/organizations/capabilities";
import type { OrganizationIdentity } from "@/publicData/identity";

export interface PublicSpaceResolverDependencies {
  readonly repository?: Pick<
    SpaceRepository,
    "get" | "getBySlug" | "list" | "listGrants"
  >;
  /** Optional canonical Organization store used by the default operator read. */
  readonly organizationRepository?: OrganizationPublicRepository;
  readonly resolvePlace?: (
    placeId: string,
  ) => Promise<SpacePlaceProjection | null> | SpacePlaceProjection | null;
  readonly resolveOrganization?: (
    organizationId: string,
  ) => Promise<OrganizationIdentity | null> | OrganizationIdentity | null;
  /** Keep public routes responsive when the backing datastore is unavailable. */
  readonly readDeadlineMs?: number;
}

const DEFAULT_PUBLIC_SPACE_READ_DEADLINE_MS = 1_500;

async function resolvePublicOperator(
  organizationId: string,
  repository?: OrganizationPublicRepository,
): Promise<OrganizationIdentity | null> {
  const result = await findPublicOrganization(
    { idOrSlug: organizationId },
    repository,
  );
  return result.found
    ? {
        id: result.projection.organization.id,
        name: result.projection.organization.displayName,
      }
    : null;
}

function withMemoizedOperators(
  dependencies: PublicSpaceResolverDependencies,
): PublicSpaceResolverDependencies {
  const resolve =
    dependencies.resolveOrganization ??
    ((organizationId: string) =>
      resolvePublicOperator(
        organizationId,
        dependencies.organizationRepository,
      ));
  const reads = new Map<string, Promise<OrganizationIdentity | null>>();
  return {
    ...dependencies,
    resolveOrganization: (organizationId) => {
      let read = reads.get(organizationId);
      if (!read) {
        read = Promise.resolve().then(() => resolve(organizationId));
        reads.set(organizationId, read);
      }
      return read;
    },
  };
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
 * Resolve a record that has already been loaded by the caller.
 *
 * Keeping the record read outside this function lets list callers reuse their
 * initial collection read while retaining the same Place, grant, operator,
 * deadline, and publication checks as an identifier lookup.
 */
async function resolvePublicSpaceRecordProjection(
  record: SpaceRecordV1,
  dependencies: PublicSpaceResolverDependencies,
  repository: Pick<SpaceRepository, "listGrants">,
  deadlineMs: number,
): Promise<PublicSpaceProjection | null> {
  const resolveOrganization =
    dependencies.resolveOrganization ??
    ((organizationId: string) =>
      resolvePublicOperator(
        organizationId,
        dependencies.organizationRepository,
      ));
  const [placeRead, grantsRead, organizationReads] = await Promise.all([
    boundedRead(
      Promise.resolve().then(() =>
        (dependencies.resolvePlace ?? resolveSpacePlace)(record.placeId),
      ),
      deadlineMs,
    ),
    boundedRead(repository.listGrants(record.id), deadlineMs),
    Promise.all(
      record.operatorOrganizationIds.map((organizationId) =>
        boundedRead(
          Promise.resolve().then(() => resolveOrganization(organizationId)),
          deadlineMs,
        ),
      ),
    ),
  ]);
  if (
    placeRead.status !== "resolved" ||
    !placeRead.value ||
    grantsRead.status !== "resolved"
  ) {
    return null;
  }

  const organizations = new Map<string, OrganizationIdentity>();
  for (const [
    index,
    organizationId,
  ] of record.operatorOrganizationIds.entries()) {
    const organizationRead = organizationReads[index];
    if (
      organizationRead?.status !== "resolved" ||
      !organizationRead.value ||
      organizationRead.value.id !== organizationId
    ) {
      return null;
    }
    organizations.set(organizationRead.value.id, organizationRead.value);
  }
  const grants: readonly SpaceGrantV1[] = grantsRead.value;

  return compilePublicSpaceProjection(record, {
    place: placeRead.value,
    organizations,
    publication: {
      placeExists: true,
      grants,
    },
  });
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
  const repository = dependencies.repository ?? createPublicSpaceRepository();
  const deadlineMs =
    dependencies.readDeadlineMs ?? DEFAULT_PUBLIC_SPACE_READ_DEADLINE_MS;
  const recordRead = await boundedRead(
    repository
      .get(identifier)
      .then((record) => record ?? repository.getBySlug(identifier)),
    deadlineMs,
  );
  if (recordRead.status !== "resolved") {
    // Checked-in projections remain available during a datastore outage.
    return checkedInProjection(identifier);
  }
  const record: SpaceRecordV1 | null = recordRead.value;
  if (!record) {
    return checkedInProjection(identifier);
  }

  return resolvePublicSpaceRecordProjection(
    record,
    dependencies,
    repository,
    deadlineMs,
  );
}

/** List every persisted Space that still satisfies public policy at read time. */
export async function listPublicSpaceProjections(
  dependencies: PublicSpaceResolverDependencies = {},
): Promise<readonly PublicSpaceProjection[]> {
  const repository = dependencies.repository ?? createPublicSpaceRepository();
  const deadlineMs =
    dependencies.readDeadlineMs ?? DEFAULT_PUBLIC_SPACE_READ_DEADLINE_MS;
  const recordsRead = await boundedRead(repository.list(), deadlineMs);
  if (recordsRead.status !== "resolved") {
    return getOperatorControlledSpaceProjections();
  }
  const records: readonly SpaceRecordV1[] = recordsRead.value;
  // Spaces share operators: resolve each Organization once per list read.
  const listDependencies = withMemoizedOperators(dependencies);
  const projections = await Promise.all(
    records.map((record) =>
      resolvePublicSpaceRecordProjection(
        record,
        listDependencies,
        repository,
        deadlineMs,
      ),
    ),
  );
  return projections.filter(
    (projection): projection is PublicSpaceProjection => projection !== null,
  );
}
