import type { OrganizationGrantV1, OrganizationRecordV1 } from "./contracts";

export type OrganizationActorKind = "person" | "service";

/** Authentication is supplied by the host; this type is not a login model. */
export interface OrganizationActor {
  readonly subjectId: string;
  readonly kind: OrganizationActorKind;
  readonly globalAdmin?: boolean;
  /** Machine scopes narrow a named service grant; they never create access. */
  readonly scopes?: readonly string[];
}

export type OrganizationOperation =
  | "read"
  | "edit-authored-fields"
  | "connect-source"
  | "review-projection"
  | "publish"
  | "manage-grants"
  | "withdraw"
  | "export"
  | "resolve-identity";

export interface OrganizationAuthorizationRequest {
  readonly actor: OrganizationActor;
  readonly organizationId: string;
  readonly grants: readonly OrganizationGrantV1[];
  readonly operation: OrganizationOperation;
  readonly now?: Date | string;
  /** Required when a global administrator uses a review-only operation. */
  readonly administrativeReason?: string;
}

export interface OrganizationAuthorizationDecision {
  readonly allowed: boolean;
  readonly reason:
    | "allowed"
    | "missing-subject"
    | "missing-grant"
    | "wrong-resource"
    | "grant-revoked"
    | "grant-not-effective"
    | "grant-expired"
    | "service-scope-missing"
    | "admin-reason-required"
    | "admin-operation-not-allowed";
  readonly grant?: OrganizationGrantV1;
}

const OPERATION_SCOPE: Readonly<
  Partial<Record<OrganizationOperation, string>>
> = {
  read: "organizations:read",
  "edit-authored-fields": "organizations:write",
  "connect-source": "organizations:write",
  "review-projection": "organizations:read",
  publish: "organizations:write",
  "manage-grants": "organizations:write",
  withdraw: "organizations:write",
  export: "organizations:read",
};

const OWNER_OPERATIONS: ReadonlySet<OrganizationOperation> = new Set([
  "read",
  "edit-authored-fields",
  "connect-source",
  "review-projection",
  "publish",
  "manage-grants",
  "withdraw",
  "export",
  "resolve-identity",
]);

const STEWARD_OPERATIONS: ReadonlySet<OrganizationOperation> = new Set([
  "read",
  "edit-authored-fields",
  "connect-source",
  "review-projection",
  "publish",
]);

const VIEWER_OPERATIONS: ReadonlySet<OrganizationOperation> = new Set([
  "read",
  "review-projection",
]);

const ROLE_ORDER: Readonly<Record<OrganizationGrantV1["role"], number>> = {
  owner: 0,
  steward: 1,
  viewer: 2,
};

function roleOperations(
  role: OrganizationGrantV1["role"],
): ReadonlySet<OrganizationOperation> {
  return role === "owner"
    ? OWNER_OPERATIONS
    : role === "steward"
      ? STEWARD_OPERATIONS
      : VIEWER_OPERATIONS;
}

const MANAGEMENT_OPERATIONS: readonly OrganizationOperation[] = [
  "read",
  "edit-authored-fields",
  "connect-source",
  "publish",
  "manage-grants",
  "withdraw",
  "export",
];

export function permissionsForOrganizationRole(
  role: OrganizationGrantV1["role"],
): readonly OrganizationOperation[] {
  return MANAGEMENT_OPERATIONS.filter((operation) =>
    roleOperations(role).has(operation),
  );
}

const ADMIN_OPERATIONS: ReadonlySet<OrganizationOperation> = new Set([
  "review-projection",
  "resolve-identity",
]);

function timestamp(value: Date | string | undefined): number {
  if (value instanceof Date) {
    return value.getTime();
  }
  if (typeof value === "string") {
    return Date.parse(value);
  }
  return Date.now();
}

function grantMatchesActor(
  grant: OrganizationGrantV1,
  actor: OrganizationActor,
): boolean {
  return (
    grant.subjectId === actor.subjectId && grant.subjectKind === actor.kind
  );
}

/** A grant is valid at the instant of evaluation, not merely when stored. */
export function isOrganizationGrantActive(
  grant: OrganizationGrantV1,
  now: Date | string = new Date(),
): boolean {
  const at = timestamp(now);
  const effectiveAt = Date.parse(grant.effectiveAt);
  if (
    !Number.isFinite(at) ||
    !Number.isFinite(effectiveAt) ||
    effectiveAt > at
  ) {
    return false;
  }
  if (grant.status !== "active" || grant.revokedAt !== null) {
    return false;
  }
  if (grant.expiresAt !== null && Date.parse(grant.expiresAt) <= at) {
    return false;
  }
  return true;
}

/**
 * Resource authorization is intentionally explicit. A role grants only the
 * operations listed for that role, and a service must present a matching
 * machine scope as well as a named grant.
 */
export function authorizeOrganizationOperation(
  request: OrganizationAuthorizationRequest,
): OrganizationAuthorizationDecision {
  const organizationId = request.organizationId.trim();
  const subjectId = request.actor.subjectId.trim();
  if (!organizationId || !subjectId) {
    return { allowed: false, reason: "missing-subject" };
  }

  if (request.actor.globalAdmin) {
    if (!ADMIN_OPERATIONS.has(request.operation)) {
      return { allowed: false, reason: "admin-operation-not-allowed" };
    }
    if (!request.administrativeReason?.trim()) {
      return { allowed: false, reason: "admin-reason-required" };
    }
    return { allowed: true, reason: "allowed" };
  }

  const matchingGrants = request.grants
    .filter(
      (candidate) =>
        candidate.organizationId === organizationId &&
        grantMatchesActor(candidate, request.actor),
    )
    .sort(
      (a, b) =>
        ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.id.localeCompare(b.id),
    );
  const firstGrant = matchingGrants[0];
  if (!firstGrant) {
    const wrongResource = request.grants.some((candidate) =>
      grantMatchesActor(candidate, request.actor),
    );
    return {
      allowed: false,
      reason: wrongResource ? "wrong-resource" : "missing-grant",
    };
  }
  // Historic claim/invitation grants may overlap. Rights come from any current
  // matching grant, never from document order or a revoked stronger role.
  const now = request.now ?? new Date();
  const activeGrants = matchingGrants.filter((candidate) =>
    isOrganizationGrantActive(candidate, now),
  );
  const grant = activeGrants.find((candidate) =>
    roleOperations(candidate.role).has(request.operation),
  );
  if (!grant) {
    if (activeGrants.length > 0) {
      return {
        allowed: false,
        reason: "missing-grant",
        grant: activeGrants[0],
      };
    }
    if (firstGrant.status !== "active" || firstGrant.revokedAt !== null) {
      return { allowed: false, reason: "grant-revoked", grant: firstGrant };
    }
    const at = timestamp(now);
    const effectiveAt = Date.parse(firstGrant.effectiveAt);
    if (
      !Number.isFinite(at) ||
      !Number.isFinite(effectiveAt) ||
      effectiveAt > at
    ) {
      return {
        allowed: false,
        reason: "grant-not-effective",
        grant: firstGrant,
      };
    }
    return { allowed: false, reason: "grant-expired", grant: firstGrant };
  }

  const requiredScope = OPERATION_SCOPE[request.operation];
  if (
    request.actor.kind === "service" &&
    requiredScope &&
    !request.actor.scopes?.includes(requiredScope)
  ) {
    return { allowed: false, reason: "service-scope-missing", grant };
  }

  return { allowed: true, reason: "allowed", grant };
}

export function canReadOrganization(
  actor: OrganizationActor,
  organizationId: string,
  grants: readonly OrganizationGrantV1[],
  now?: Date | string,
): boolean {
  return authorizeOrganizationOperation({
    actor,
    organizationId,
    grants,
    operation: "read",
    now,
  }).allowed;
}

export function canEditOrganization(
  actor: OrganizationActor,
  organizationId: string,
  grants: readonly OrganizationGrantV1[],
  now?: Date | string,
): boolean {
  return authorizeOrganizationOperation({
    actor,
    organizationId,
    grants,
    operation: "edit-authored-fields",
    now,
  }).allowed;
}

export function canPublishOrganization(
  actor: OrganizationActor,
  organization: OrganizationRecordV1,
  grants: readonly OrganizationGrantV1[],
  now?: Date | string,
): boolean {
  if (
    organization.lifecycle !== "active" ||
    organization.identityState === "contested" ||
    organization.stewardship === "disputed"
  ) {
    return false;
  }
  return authorizeOrganizationOperation({
    actor,
    organizationId: organization.id,
    grants,
    operation: "publish",
    now,
  }).allowed;
}

/** Public source-backed identity remains discoverable while unclaimed. */
export function isPublicOrganization(
  organization: OrganizationRecordV1,
): boolean {
  return (
    organization.lifecycle === "active" &&
    organization.identityState !== "contested" &&
    organization.stewardship !== "disputed"
  );
}

export interface OrganizationPolicyIssue {
  readonly field: string;
  readonly message: string;
}

/** Additional invariants beyond the strict wire schema. */
export function validateOrganizationPolicy(
  organization: OrganizationRecordV1,
): readonly OrganizationPolicyIssue[] {
  const issues: OrganizationPolicyIssue[] = [];
  const aliases = new Set<string>();
  for (const alias of organization.aliases) {
    const normalized = alias.trim().toLocaleLowerCase();
    if (normalized === organization.displayName.trim().toLocaleLowerCase()) {
      issues.push({
        field: "aliases",
        message: "Aliases must differ from displayName",
      });
    }
    if (aliases.has(normalized)) {
      issues.push({ field: "aliases", message: "Aliases must be unique" });
    }
    aliases.add(normalized);
  }
  if (
    organization.lifecycle === "closed" &&
    organization.stewardship === "stewarded"
  ) {
    issues.push({
      field: "stewardship",
      message:
        "A closed Organization cannot retain an active stewardship claim",
    });
  }
  if (
    organization.identityState === "contested" &&
    organization.stewardship === "stewarded"
  ) {
    issues.push({
      field: "identityState",
      message: "A contested identity cannot be published as stewarded",
    });
  }
  return issues;
}
