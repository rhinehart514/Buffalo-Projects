import { randomUUID } from "node:crypto";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { verifyNetworkSubject, type NetworkSubject } from "@/lib/networkAuth";
import { invalidatePublicReadModel } from "@/lib/publicReadCache";
import { canPublishOrganization } from "@/organizations/policy";
import {
  createOrganizationRepository,
  type OrganizationRepository,
} from "@/organizations/repository";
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
export const SPACE_CACHE_CONTROL = "private, no-store";

export const mutationCommandSchema = z
  .object({
    expectedRevision: z.number().int().positive(),
    reason: z.string().trim().min(1).max(500),
    requestId: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

const timestampSchema = z
  .string()
  .trim()
  .refine(
    (value) => Number.isFinite(Date.parse(value)),
    "must be a valid timestamp",
  );

const authorlessCapabilitySchema = z
  .object({
    id: z.string().trim().min(1).max(120),
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(1_000),
  })
  .strict();

const availabilityWindowSchema = z
  .object({
    startsAt: timestampSchema,
    endsAt: timestampSchema,
    label: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .refine(
    (window) => Date.parse(window.endsAt) > Date.parse(window.startsAt),
    "availability windows must end after they start",
  );

const authorlessAvailabilitySchema = z
  .object({
    summary: z.string().trim().min(1).max(1_000),
    timezone: z.string().trim().min(1).max(100).optional(),
    windows: z.array(availabilityWindowSchema).max(100).optional(),
  })
  .strict();

/** Only authored, mutable Space fields may cross the update boundary. */
export const spacePatchSchema = z
  .object({
    displayName: z.string().trim().min(1).max(200).optional(),
    authoredDescription: z
      .string()
      .trim()
      .min(1)
      .max(10_000)
      .nullable()
      .optional(),
    canonicalWebsite: z.string().trim().url().nullable().optional(),
    publicAccessSummary: z
      .string()
      .trim()
      .min(1)
      .max(10_000)
      .nullable()
      .optional(),
    publicCapabilities: z.array(authorlessCapabilitySchema).max(100).optional(),
    publicAvailability: authorlessAvailabilitySchema.nullable().optional(),
    cohortRequests: z.enum(["closed", "invited", "open"]).optional(),
    allowedEmbedOrigins: z
      .array(z.string().trim().url())
      .max(50)
      .refine(
        (origins) => origins.every((origin) => isHttpsOrigin(origin)),
        "allowedEmbedOrigins must contain HTTPS origins without paths",
      )
      .optional(),
  })
  .strict()
  .refine(
    (patch) => Object.keys(patch).length > 0,
    "at least one Space field is required",
  );

export const spaceUpdateCommandSchema = mutationCommandSchema
  .merge(spacePatchSchema)
  .strict()
  .refine(
    (command) =>
      Object.keys(command).some(
        (key) => !["expectedRevision", "reason", "requestId"].includes(key),
      ),
    "at least one Space field is required",
  );

export const spaceRequestBodySchema = z
  .object({
    requestedStartsAt: timestampSchema,
    requestedEndsAt: timestampSchema,
    approximateGroupSize: z.number().int().positive().max(10_000),
    purposeSummary: z.string().trim().min(1).max(2_000),
    accessNeeds: z.string().trim().min(1).max(2_000).nullable().optional(),
    equipmentNeeds: z.string().trim().min(1).max(2_000).nullable().optional(),
    contact: z.string().trim().min(1).max(320),
    expiresAt: timestampSchema.nullable().optional(),
  })
  .strict()
  .refine(
    (body) =>
      Date.parse(body.requestedEndsAt) > Date.parse(body.requestedStartsAt),
    "requested window must end after it starts",
  );

export const decisionBodySchema = mutationCommandSchema
  .extend({
    expectedRequestUpdatedAt: timestampSchema,
    status: z.enum(["accepted", "declined", "expired", "cancelled"]),
    response: z.string().trim().min(1).max(2_000).nullable().optional(),
    conditions: z.string().trim().min(1).max(2_000).nullable().optional(),
  })
  .strict();

function isHttpsOrigin(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === "https:" &&
      parsed.pathname === "/" &&
      parsed.search === "" &&
      parsed.hash === "" &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}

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
  return Response.json(body, {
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
export function invalidateSpaceProjection(space: SpaceRecordV1): void {
  try {
    invalidatePublicReadModel("spaces", "cohortSessions");
    revalidateTag(`space:${space.id}`);
    revalidatePath(`/spaces/${space.slug}`);
    revalidatePath("/", "page");
    revalidatePath("/events", "page");
    revalidatePath("/events/calendar.ics");
    revalidatePath("/cohorts/[slug]", "page");
    revalidatePath(`/api/spaces/${space.slug}`);
  } catch {
    // A dynamic route has no stale cache to invalidate. Keep the write result.
  }
}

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

export async function authenticatedSubject(
  request: Request,
): Promise<NetworkSubject | null> {
  return verifyNetworkSubject(request);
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
