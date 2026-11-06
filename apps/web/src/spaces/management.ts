import "server-only";

import { randomUUID } from "node:crypto";

import type { z } from "zod";

import { type NetworkSubject } from "@/lib/http/networkAuth";
import { canPublishOrganization } from "@/organizations/policy";
import {
  createOrganizationRepository,
  type OrganizationRepository,
} from "@/organizations/repository";
import { updateSpace } from "@/spaces/capabilities";
import type {
  spaceUpdateCommandSchema,
  spaceRequestBodySchema,
} from "@/spaces/commands";
import { spacePatchSchema } from "@/spaces/commands";
import {
  type SpaceAuthor,
  type SpaceFieldAttribution,
  type SpaceGrantV1,
  type SpaceRecordV1,
  type SpaceUseRequestV1,
} from "@/spaces/contracts";
import { authorizeSpaceOperation } from "@/spaces/policy";
import {
  createSpaceRepository,
  type SpacePatch,
  type SpaceRepository,
} from "@/spaces/repository";

export function actorForSubject(subject: NetworkSubject): SpaceAuthor {
  return {
    kind: "person",
    id: subject.uid,
    label: subject.email ?? subject.uid,
  };
}

/**
 * Resolve a named operator Organization only from server-owned stewardship and
 * grant records. The authenticated subject never supplies the Organization id.
 */
export async function authorizedSpaceOperator(
  record: SpaceRecordV1,
  subject: NetworkSubject,
  repository: OrganizationRepository = createOrganizationRepository(),
): Promise<{ readonly id: string; readonly label: string } | null> {
  for (const organizationId of record.operatorOrganizationIds) {
    const operator =
      (await repository.get(organizationId)) ??
      (await repository.getBySlug(organizationId));
    if (
      !operator ||
      operator.id !== organizationId ||
      operator.stewardship !== "stewarded"
    ) {
      continue;
    }
    const grants = await repository.listGrants(operator.id);
    if (
      canPublishOrganization(
        { subjectId: subject.uid, kind: "person" },
        operator,
        grants,
      )
    ) {
      return { id: operator.id, label: operator.displayName };
    }
  }
  return null;
}

/** Organization-issued Space grants remain valid only while membership can publish. */
export async function currentSpaceGrants(
  record: SpaceRecordV1,
  subject: NetworkSubject,
  grants: readonly SpaceGrantV1[],
  repository: OrganizationRepository = createOrganizationRepository(),
): Promise<readonly SpaceGrantV1[]> {
  const operatorIds = [
    ...new Set(
      grants
        .filter(
          (grant) =>
            grant.subjectKind === "person" &&
            grant.subjectId === subject.uid &&
            grant.issuedBy.kind === "organization",
        )
        .map((grant) => grant.issuedBy.id),
    ),
  ];
  const validOperators = new Set<string>();
  for (const id of operatorIds) {
    if (!record.operatorOrganizationIds.includes(id)) {
      continue;
    }
    const operator = await repository.get(id);
    if (!operator || operator.stewardship !== "stewarded") {
      continue;
    }
    const organizationGrants = await repository.listGrants(id);
    if (
      canPublishOrganization(
        { subjectId: subject.uid, kind: "person" },
        operator,
        organizationGrants,
      )
    ) {
      validOperators.add(id);
    }
  }
  return grants.filter(
    (grant) =>
      grant.issuedBy.kind !== "organization" ||
      grant.subjectId !== subject.uid ||
      validOperators.has(grant.issuedBy.id),
  );
}

export async function resolveSpaceRecord(
  identifier: string,
  repository: SpaceRepository = createSpaceRepository(),
): Promise<SpaceRecordV1 | null> {
  const normalized = identifier.trim();
  if (!normalized) {
    return null;
  }
  return (
    (await repository.get(normalized)) ??
    (await repository.getBySlug(normalized))
  );
}

export async function authorizedSpace(
  identifier: string,
  subject: NetworkSubject,
  operation: Parameters<typeof authorizeSpaceOperation>[0]["operation"],
  repository: SpaceRepository = createSpaceRepository(),
): Promise<{
  readonly record: SpaceRecordV1;
  readonly grants: Awaited<ReturnType<SpaceRepository["listGrants"]>>;
  readonly role: ReturnType<typeof authorizeSpaceOperation>["role"];
}> {
  const record = await resolveSpaceRecord(identifier, repository);
  if (!record) {
    throw Object.assign(new Error("Space not found"), { code: "not-found" });
  }
  const grants = await currentSpaceGrants(
    record,
    subject,
    await repository.listGrants(record.id),
  );
  const decision = authorizeSpaceOperation({
    record,
    // Firebase sessions represent people. Organization and service grants
    // cannot authorize a session even if an identifier happens to collide.
    grants: grants.filter((grant) => grant.subjectKind === "person"),
    subjectId: subject.uid,
    operation,
  });
  if (!decision.allowed) {
    throw Object.assign(new Error("Space not found"), { code: "unauthorized" });
  }
  return { record, grants, role: decision.role };
}

function fieldAttribution(
  field: SpaceFieldAttribution["field"],
  actor: SpaceAuthor,
  effectiveAt: string,
): SpaceFieldAttribution {
  return { field, author: actor, effectiveAt };
}

const ATTRIBUTED_FIELDS = new Set<string>([
  "displayName",
  "authoredDescription",
  "canonicalWebsite",
  "publicAccessSummary",
  "publicCapabilities",
  "publicAvailability",
  "cohortRequests",
  "allowedEmbedOrigins",
]);

/** Apply server-owned authorship to every field changed by an operator. */
function authoredSpacePatch(
  record: SpaceRecordV1,
  rawPatch: z.infer<typeof spacePatchSchema>,
  actor: SpaceAuthor,
  effectiveAt: string,
): SpacePatch {
  const changedFields = Object.keys(rawPatch).filter(
    (field): field is SpaceFieldAttribution["field"] =>
      ATTRIBUTED_FIELDS.has(field),
  );
  const { publicCapabilities, publicAvailability, ...fields } = rawPatch;
  const patch: { -readonly [Key in keyof SpacePatch]: SpacePatch[Key] } =
    fields;
  if ("publicCapabilities" in rawPatch) {
    patch.publicCapabilities = publicCapabilities?.map((capability) => ({
      ...capability,
      author: actor,
      effectiveAt,
    }));
  }
  if ("publicAvailability" in rawPatch) {
    patch.publicAvailability = publicAvailability
      ? {
          ...publicAvailability,
          author: actor,
          effectiveAt,
        }
      : publicAvailability;
  }
  if (changedFields.length > 0) {
    patch.fieldAttributions = [
      ...(record.fieldAttributions ?? []).filter(
        (attribution) => !changedFields.includes(attribution.field),
      ),
      ...changedFields.map((field) =>
        fieldAttribution(field, actor, effectiveAt),
      ),
    ];
  }
  return patch;
}

export function createSpaceRequest(
  spaceId: string,
  subject: NetworkSubject,
  body: z.infer<typeof spaceRequestBodySchema>,
  now = new Date().toISOString(),
): SpaceUseRequestV1 {
  return {
    schemaVersion: 1,
    id: `request-${randomUUID()}`,
    spaceId,
    requesterId: subject.uid,
    requesterKind: "person",
    requestedStartsAt: body.requestedStartsAt,
    requestedEndsAt: body.requestedEndsAt,
    approximateGroupSize: body.approximateGroupSize,
    purposeSummary: body.purposeSummary,
    accessNeeds: body.accessNeeds ?? null,
    equipmentNeeds: body.equipmentNeeds ?? null,
    contact: body.contact,
    status: "requested",
    createdAt: now,
    updatedAt: now,
    expiresAt: body.expiresAt ?? null,
    operatorResponse: null,
    conditions: null,
  };
}

export async function readManagedSpace(
  identifier: string,
  subject: NetworkSubject,
  repository: SpaceRepository = createSpaceRepository(),
) {
  try {
    return await authorizedSpace(identifier, subject, "read", repository);
  } catch {
    const record = await resolveSpaceRecord(identifier, repository);
    if (!record) {
      throw Object.assign(new Error("Space not found"), { code: "not-found" });
    }
    if (!(await authorizedSpaceOperator(record, subject))) {
      throw Object.assign(new Error("Space not found"), {
        code: "unauthorized",
      });
    }
    return {
      record,
      grants: await repository.listGrants(record.id),
      role: "operator-steward" as const,
    };
  }
}

export async function updateManagedSpace(
  identifier: string,
  subject: NetworkSubject,
  command: z.infer<typeof spaceUpdateCommandSchema>,
  repository: SpaceRepository = createSpaceRepository(),
) {
  const { record, grants } = await authorizedSpace(
    identifier,
    subject,
    "edit",
    repository,
  );
  const { expectedRevision, reason, requestId, ...rawPatch } = command;
  const actor = actorForSubject(subject);
  const patch = authoredSpacePatch(
    record,
    spacePatchSchema.parse(rawPatch),
    actor,
    new Date().toISOString(),
  );
  const options = {
    subjectId: subject.uid,
    grants,
    actor,
    expectedRevision,
    reason,
  };
  if (requestId) {
    Object.assign(options, { requestId });
  }
  return updateSpace(record.id, patch, options, { repository });
}
