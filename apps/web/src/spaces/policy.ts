import {
  type SpaceAuthoredField,
  type SpaceAuthor,
  type SpaceGrantV1,
  type SpaceLifecycle,
  type SpaceRecordV1,
  type SpaceRequestStatus,
  type SpaceUseRequestV1,
  type SpaceRole,
} from "./contracts";

/** Stable permission references used by manifests and machine adapters. */
export const SPACE_PERMISSIONS = {
  read: "spaces/permissions#read",
  manage: "spaces/permissions#manage",
  publish: "spaces/permissions#publish",
  manageGrants: "spaces/permissions#manageGrants",
  manageRequests: "spaces/permissions#manageRequests",
  export: "spaces/permissions#export",
  withdraw: "spaces/permissions#withdraw",
} as const;

export type SpacePermission =
  (typeof SPACE_PERMISSIONS)[keyof typeof SPACE_PERMISSIONS];

export type SpaceOperation =
  | "read"
  | "edit"
  | "publish"
  | "manage-grants"
  | "manage-requests"
  | "export"
  | "withdraw";

export const SPACE_ROLE_PERMISSIONS: Readonly<
  Record<SpaceRole, readonly SpacePermission[]>
> = {
  owner: [
    SPACE_PERMISSIONS.read,
    SPACE_PERMISSIONS.manage,
    SPACE_PERMISSIONS.publish,
    SPACE_PERMISSIONS.manageGrants,
    SPACE_PERMISSIONS.manageRequests,
    SPACE_PERMISSIONS.export,
    SPACE_PERMISSIONS.withdraw,
  ],
  manager: [
    SPACE_PERMISSIONS.read,
    SPACE_PERMISSIONS.manage,
    SPACE_PERMISSIONS.publish,
    SPACE_PERMISSIONS.manageRequests,
    SPACE_PERMISSIONS.export,
  ],
  service: [SPACE_PERMISSIONS.read],
};

export interface SpacePublicationContext {
  /** `false` is an explicit failed Place lookup; omitted means unresolved. */
  readonly placeExists?: boolean;
  readonly grants?: readonly SpaceGrantV1[];
  readonly now?: string;
}

export interface SpacePublicationAssessment {
  readonly ready: boolean;
  readonly missing: readonly string[];
  readonly reasons: readonly string[];
}

export interface SpaceAuthorizationContext {
  readonly record: SpaceRecordV1;
  readonly grants: readonly SpaceGrantV1[];
  readonly subjectId: string;
  readonly operation: SpaceOperation;
  readonly now?: string;
}

export interface SpaceAuthorizationResult {
  readonly allowed: boolean;
  readonly role: SpaceRole | null;
  readonly permission: SpacePermission | null;
  readonly reason:
    | "granted"
    | "missing-grant"
    | "revoked-grant"
    | "expired-grant"
    | "wrong-resource"
    | "unknown-operation";
}

export class SpacePolicyError extends Error {
  readonly code:
    | "invalid-transition"
    | "not-ready"
    | "invalid-request-transition"
    | "request-not-allowed";
  readonly missing: readonly string[];

  constructor(
    code: SpacePolicyError["code"],
    message: string,
    missing: readonly string[] = [],
  ) {
    super(message);
    this.name = "SpacePolicyError";
    this.code = code;
    this.missing = missing;
  }
}

const OPERATION_PERMISSION: Readonly<
  Partial<Record<SpaceOperation, SpacePermission>>
> = {
  read: SPACE_PERMISSIONS.read,
  edit: SPACE_PERMISSIONS.manage,
  publish: SPACE_PERMISSIONS.publish,
  "manage-grants": SPACE_PERMISSIONS.manageGrants,
  "manage-requests": SPACE_PERMISSIONS.manageRequests,
  export: SPACE_PERMISSIONS.export,
  withdraw: SPACE_PERMISSIONS.withdraw,
};

const MANAGEMENT_OPERATIONS: readonly SpaceOperation[] = [
  "read",
  "edit",
  "publish",
  "manage-grants",
  "manage-requests",
  "export",
  "withdraw",
];

export function spaceManagementPermissions(
  role: string,
): readonly SpaceOperation[] {
  if (role !== "owner" && role !== "manager" && role !== "service") {
    return [];
  }
  return MANAGEMENT_OPERATIONS.filter((operation) => {
    const permission = OPERATION_PERMISSION[operation];
    return (
      permission !== undefined &&
      SPACE_ROLE_PERMISSIONS[role].includes(permission)
    );
  });
}

export function canManageSpaceRole(role: string): boolean {
  return spaceManagementPermissions(role).includes("edit");
}

const LIFECYCLE_TRANSITIONS: Readonly<
  Record<SpaceLifecycle, readonly SpaceLifecycle[]>
> = {
  draft: ["draft", "active", "paused", "closed"],
  active: ["active", "paused", "closed"],
  paused: ["paused", "active", "closed"],
  closed: ["closed"],
};

const REQUEST_TRANSITIONS: Readonly<
  Record<SpaceRequestStatus, readonly SpaceRequestStatus[]>
> = {
  requested: ["requested", "accepted", "declined", "expired", "cancelled"],
  accepted: ["accepted", "cancelled"],
  declined: ["declined"],
  expired: ["expired"],
  cancelled: ["cancelled"],
};

function normalizedNow(now: string | undefined): number {
  const parsed = Date.parse(now ?? new Date().toISOString());
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function activeGrant(
  grant: SpaceGrantV1,
  spaceId: string,
  now: number,
): boolean {
  if (grant.spaceId !== spaceId || grant.status !== "active") {
    return false;
  }
  return grant.expiresAt === null || Date.parse(grant.expiresAt) > now;
}

function hasOperatorAcceptance(
  record: SpaceRecordV1,
  organizationId: string,
): boolean {
  return (record.operatorAcceptances ?? []).some(
    (acceptance) => acceptance.organizationId === organizationId,
  );
}

function fieldAttribution(
  record: SpaceRecordV1,
  field: SpaceAuthoredField,
): boolean {
  return (record.fieldAttributions ?? []).some(
    (attribution) =>
      attribution.field === field &&
      Boolean(attribution.author.id.trim()) &&
      Number.isFinite(Date.parse(attribution.effectiveAt)),
  );
}

function validAuthor(author: SpaceAuthor | undefined): boolean {
  return Boolean(author?.id.trim() && author.label.trim());
}

function hasActiveOperatorManager(
  record: SpaceRecordV1,
  grants: readonly SpaceGrantV1[],
  now: number,
): boolean {
  return grants.some(
    (grant) =>
      activeGrant(grant, record.id, now) &&
      (grant.role === "manager" || grant.role === "owner") &&
      grant.issuedBy.kind === "organization" &&
      record.operatorOrganizationIds.includes(grant.issuedBy.id) &&
      hasOperatorAcceptance(record, grant.issuedBy.id),
  );
}

/**
 * Evaluate whether an operator-controlled Space can enter its public active
 * state. Unknown Place state fails closed when `placeExists` is explicitly
 * false; callers that have not loaded Place yet should leave it omitted and
 * resolve it before committing.
 */
export function assessSpacePublication(
  record: SpaceRecordV1,
  context: SpacePublicationContext = {},
): SpacePublicationAssessment {
  const missing: string[] = [];
  const reasons: string[] = [];
  if (context.placeExists !== true) {
    missing.push("canonical Place");
    reasons.push("The Space must reference an evidence-supported Place.");
  }
  if (record.operatorOrganizationIds.length === 0) {
    missing.push("operator Organization");
    reasons.push("At least one operator Organization is required.");
  }
  if (record.operatorOrganizationIds.length > 0) {
    const accepted = record.operatorOrganizationIds.some((organizationId) =>
      hasOperatorAcceptance(record, organizationId),
    );
    if (!accepted) {
      missing.push("operator acceptance");
      reasons.push(
        "An operator must explicitly accept the Space relationship.",
      );
    }
  }
  if (
    !hasActiveOperatorManager(
      record,
      context.grants ?? [],
      normalizedNow(context.now),
    )
  ) {
    missing.push("active operator manager");
    reasons.push(
      "At least one active manager must be authorized by an operator.",
    );
  }
  if (!fieldAttribution(record, "displayName")) {
    missing.push("displayName authorship");
    reasons.push("The published name needs an author and effective date.");
  }
  if (
    record.authoredDescription !== null &&
    !fieldAttribution(record, "authoredDescription")
  ) {
    missing.push("description authorship");
    reasons.push("The public description needs an author and effective date.");
  }
  if (
    record.publicAccessSummary !== null &&
    !fieldAttribution(record, "publicAccessSummary")
  ) {
    missing.push("access authorship");
    reasons.push("Public access facts need an author and effective date.");
  }
  if (
    record.canonicalWebsite !== null &&
    !fieldAttribution(record, "canonicalWebsite")
  ) {
    missing.push("website authorship");
    reasons.push("The canonical website needs an author and effective date.");
  }
  for (const capability of record.publicCapabilities) {
    if (!validAuthor(capability.author) || !capability.effectiveAt) {
      missing.push(`capability authorship: ${capability.id}`);
      reasons.push(
        "Every published capability needs an author and effective date.",
      );
    }
  }
  if (record.publicAvailability !== null) {
    if (
      !validAuthor(record.publicAvailability.author) ||
      !record.publicAvailability.effectiveAt
    ) {
      missing.push("availability authorship");
      reasons.push("Public availability needs an author and effective date.");
    }
  }
  if (record.lifecycle === "closed") {
    missing.push("non-closed lifecycle");
    reasons.push("A closed Space cannot be published.");
  }
  return { ready: missing.length === 0, missing, reasons };
}

/** A Space is publicly discoverable only when it is active and publication-ready. */
export function isPublicSpace(
  record: SpaceRecordV1,
  context: SpacePublicationContext = {},
): boolean {
  return (
    record.lifecycle === "active" &&
    assessSpacePublication(record, context).ready
  );
}

/** Resolve exact resource permission; stale or unrelated grants fail closed. */
export function authorizeSpaceOperation(
  context: SpaceAuthorizationContext,
): SpaceAuthorizationResult {
  const permission = OPERATION_PERMISSION[context.operation];
  if (!permission) {
    return {
      allowed: false,
      role: null,
      permission: null,
      reason: "unknown-operation",
    };
  }
  const now = normalizedNow(context.now);
  const matching = context.grants.filter(
    (grant) =>
      grant.spaceId === context.record.id &&
      grant.subjectId === context.subjectId,
  );
  if (matching.length === 0) {
    return { allowed: false, role: null, permission, reason: "missing-grant" };
  }
  let revoked = false;
  let expired = false;
  for (const grant of matching) {
    if (grant.status === "revoked") {
      revoked = true;
      continue;
    }
    if (
      grant.status === "expired" ||
      (grant.expiresAt !== null && Date.parse(grant.expiresAt) <= now)
    ) {
      expired = true;
      continue;
    }
    if (SPACE_ROLE_PERMISSIONS[grant.role].includes(permission)) {
      return { allowed: true, role: grant.role, permission, reason: "granted" };
    }
  }
  return {
    allowed: false,
    role: null,
    permission,
    reason: revoked
      ? "revoked-grant"
      : expired
        ? "expired-grant"
        : "wrong-resource",
  };
}

/** Apply an allowed lifecycle transition without mutating the input record. */
export function transitionSpaceLifecycle(
  record: SpaceRecordV1,
  nextLifecycle: SpaceLifecycle,
  context: SpacePublicationContext = {},
): SpaceRecordV1 {
  if (!LIFECYCLE_TRANSITIONS[record.lifecycle].includes(nextLifecycle)) {
    throw new SpacePolicyError(
      "invalid-transition",
      `Space cannot transition from ${record.lifecycle} to ${nextLifecycle}`,
    );
  }
  if (nextLifecycle === "active") {
    const assessment = assessSpacePublication(record, context);
    if (!assessment.ready) {
      throw new SpacePolicyError(
        "not-ready",
        `Space is not ready: ${assessment.missing.join(", ")}`,
        assessment.missing,
      );
    }
  }
  return { ...record, lifecycle: nextLifecycle };
}

export interface SpaceRequestPolicyContext {
  readonly now?: string;
  /** Required when the operator has limited requests to invited groups. */
  readonly invited?: boolean;
}

/** Validate the minimum operator-facing context for a use request. */
export function assessSpaceUseRequest(
  record: SpaceRecordV1,
  request: SpaceUseRequestV1,
  context: SpaceRequestPolicyContext = {},
): { readonly allowed: boolean; readonly missing: readonly string[] } {
  const missing: string[] = [];
  if (request.spaceId !== record.id) {
    missing.push("matching Space");
  }
  if (record.lifecycle !== "active") {
    missing.push("active Space");
  }
  if (record.cohortRequests === "closed") {
    missing.push("open request channel");
  }
  if (record.cohortRequests === "invited" && context.invited !== true) {
    missing.push("operator invitation");
  }
  const startsAt = Date.parse(request.requestedStartsAt);
  const now = normalizedNow(context.now);
  if (!Number.isFinite(startsAt) || startsAt <= now) {
    missing.push("future requested window");
  }
  return { allowed: missing.length === 0, missing };
}

/** Apply only explicit, recoverable request transitions. */
export function transitionSpaceUseRequest(
  request: SpaceUseRequestV1,
  nextStatus: SpaceRequestStatus,
  context: SpaceRequestPolicyContext = {},
): SpaceUseRequestV1 {
  if (!REQUEST_TRANSITIONS[request.status].includes(nextStatus)) {
    throw new SpacePolicyError(
      "invalid-request-transition",
      `Space request cannot transition from ${request.status} to ${nextStatus}`,
    );
  }
  if (nextStatus === "accepted" && request.expiresAt !== null) {
    const now = normalizedNow(context.now);
    if (Date.parse(request.expiresAt) <= now) {
      throw new SpacePolicyError(
        "request-not-allowed",
        "An expired Space request cannot be accepted",
      );
    }
  }
  return { ...request, status: nextStatus };
}
