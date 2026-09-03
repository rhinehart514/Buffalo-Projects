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
  /** Keep public routes responsive when the backing datastore is unavailable. */
  readonly readDeadlineMs?: number;
}

const DEFAULT_PUBLIC_SPACE_READ_DEADLINE_MS = 1_500;

type BoundedRead<T> =
  | { readonly status: "resolved"; readonly value: T }
  | { readonly status: "failed" | "timed-out" };

/**
 * Settle a datastore read without leaving an active timeout or an unhandled
 * late rejection. Firestore reads are not abortable, so late results are
 * deliberately observed and ignored after the public response has fallen back.
 */
function boundedRead<T>(
  operation: Promise<T>,
  deadlineMs: number,
): Promise<BoundedRead<T>> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(
      () => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve({ status: "timed-out" });
      },
      Math.max(1, deadlineMs),
    );

    void operation.then(
      (value) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve({ status: "resolved", value });
      },
      () => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve({ status: "failed" });
      },
    );
  });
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

  const resolveOrganization =
    dependencies.resolveOrganization ?? resolvePublicOperator;
  const [placeRead, grantsRead, organizationReads] = await Promise.all([
    boundedRead(
      Promise.resolve().then(() =>
        (dependencies.resolvePlace ?? resolveEvidenceBackedSpacePlace)(
          record.placeId,
        ),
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

/** List every persisted Space that still satisfies public policy at read time. */
export async function listPublicSpaceProjections(
  dependencies: PublicSpaceResolverDependencies = {},
): Promise<readonly PublicSpaceProjection[]> {
  const repository = dependencies.repository ?? createSpaceRepository();
  const deadlineMs =
    dependencies.readDeadlineMs ?? DEFAULT_PUBLIC_SPACE_READ_DEADLINE_MS;
  const recordsRead = await boundedRead(repository.list(), deadlineMs);
  if (recordsRead.status !== "resolved") {
    return getOperatorControlledSpaceProjections();
  }
  const records: readonly SpaceRecordV1[] = recordsRead.value;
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
