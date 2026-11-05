import { randomUUID } from "node:crypto";

import { z } from "zod";

import { CACHE_CONTROL } from "@/lib/http/cache";
import { type NetworkSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import { canPublishOrganization } from "@/organizations/policy";
import {
  createOrganizationRepository,
  type OrganizationRepository,
} from "@/organizations/repository";
import type {
  spacePatchSchema,
  spaceRequestBodySchema,
} from "@/spaces/commands";
import {
  type SpaceAuthor,
  type SpaceAvailability,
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

/**
 * The management API is deliberately composed from the domain boundary. It
 * never accepts a subject id or an authorship identity from the request body:
 * both come from the verified Firebase subject and the Space grant.
 */
export const SPACE_CACHE_CONTROL = CACHE_CONTROL.privateNoStore;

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

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Response serialization is the final JSON boundary for validated route data.
export function privateJson(body: unknown, status = 200): Response {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": SPACE_CACHE_CONTROL },
  });
}

/**
 * The Firebase subject is an internal authorization binding, not operator or
 * requester-facing identity. The supplied contact is the deliberate handoff.
 */
export function spaceRequestResponse(request: SpaceUseRequestV1) {
  const { requesterId: _requesterId, ...response } = request;
  return response;
}

/** Revalidation is best-effort outside a Next request cache context (e.g. unit tests). */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Route failures are normalized into a safe response at this boundary.
export function errorBody(error: unknown): {
  status: number;
  body: { error: string };
} {
  if (error instanceof z.ZodError) {
    return { status: 400, body: { error: "Invalid Space command" } };
  }
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? (error as { code?: unknown }).code
      : undefined;
  if (code === "not-found" || code === "not_found") {
    return { status: 404, body: { error: "Space not found" } };
  }
  if (code === "conflict" || code === "revision_conflict") {
    return {
      status: 409,
      body: { error: "Space changed; reload before retrying" },
    };
  }
  if (code === "unauthorized") {
    return { status: 404, body: { error: "Space not found" } };
  }
  if (
    code === "policy" ||
    code === "not-ready" ||
    code === "invalid-transition"
  ) {
    return { status: 422, body: { error: "Space operation is not allowed" } };
  }
  return { status: 500, body: { error: "Space operation failed" } };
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

const ATTRIBUTED_FIELDS = new Set<SpaceFieldAttribution["field"]>([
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
export function authoredSpacePatch(
  record: SpaceRecordV1,
  rawPatch: z.infer<typeof spacePatchSchema>,
  actor: SpaceAuthor,
  effectiveAt: string,
): SpacePatch {
  const changedFields = Object.keys(rawPatch).filter(
    (field): field is SpaceFieldAttribution["field"] =>
      ATTRIBUTED_FIELDS.has(field as SpaceFieldAttribution["field"]),
  );
  return {
    ...rawPatch,
    ...(rawPatch.publicCapabilities
      ? {
          publicCapabilities: rawPatch.publicCapabilities.map((capability) => ({
            ...capability,
            author: actor,
            effectiveAt,
          })),
        }
      : {}),
    ...(rawPatch.publicAvailability
      ? {
          publicAvailability: {
            ...rawPatch.publicAvailability,
            author: actor,
            effectiveAt,
          } as SpaceAvailability,
        }
      : {}),
    ...(changedFields.length > 0
      ? {
          fieldAttributions: [
            ...(record.fieldAttributions ?? []).filter(
              (attribution) => !changedFields.includes(attribution.field),
            ),
            ...changedFields.map((field) =>
              fieldAttribution(field, actor, effectiveAt),
            ),
          ],
        }
      : {}),
  };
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
