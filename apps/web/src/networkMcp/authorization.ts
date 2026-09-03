import { z } from "zod";

import {
  networkMcpScopeSchema,
  networkResourceRefSchema,
  type NetworkMcpCommand,
  type NetworkMcpScope,
  type NetworkResourceRef,
} from "./contracts";

export const networkGrantStatusSchema = z.enum(["active", "revoked"]);
export type NetworkGrantStatus = z.infer<typeof networkGrantStatusSchema>;

/** Resource-local roles. A role is never treated as a global account type. */
export const networkGrantRoleSchema = z.enum([
  "owner",
  "steward",
  "manager",
  "convener",
  "facilitator",
  "participant",
  "service",
]);
export type NetworkGrantRole = z.infer<typeof networkGrantRoleSchema>;

export const networkGrantSchema = z
  .object({
    id: z.string().trim().min(1).max(200),
    resource: networkResourceRefSchema,
    subject: z.string().trim().min(1).max(200),
    role: networkGrantRoleSchema,
    issuer: z.string().trim().min(1).max(200),
    scopes: z.array(networkMcpScopeSchema).min(1).max(6),
    status: networkGrantStatusSchema,
    effectiveAt: z.string().datetime({ offset: true }),
    expiresAt: z.string().datetime({ offset: true }).nullable(),
    revokedAt: z.string().datetime({ offset: true }).nullable(),
  })
  .strict();
export type NetworkGrant = z.infer<typeof networkGrantSchema>;

export interface AuthenticatedMcpPrincipal {
  /** Stable subject from the verified access token; never a display name. */
  readonly subject: string;
  /** OAuth client identifier from the validated token. */
  readonly clientId: string;
  /** Scopes granted to this access token. */
  readonly scopes: readonly NetworkMcpScope[];
  /** RFC 8707 resource URI that the token was issued for. */
  readonly resource: string;
  /** Expiry from the validated token, in epoch milliseconds. */
  readonly expiresAt?: number;
}

export interface ResourceGrantResolver {
  /** Resolve one exact resource grant. Returning null must be treated as deny. */
  resolveGrant(input: {
    readonly resource: NetworkResourceRef;
    readonly subject: string;
  }): Promise<NetworkGrant | null>;
}

export type NetworkAuthorizationFailure =
  | "invalid_principal"
  | "token_expired"
  | "scope_missing"
  | "grant_missing"
  | "grant_mismatch"
  | "grant_revoked"
  | "grant_not_effective"
  | "grant_expired"
  | "role_not_allowed";

export interface NetworkAuthorizationDecision {
  readonly allowed: boolean;
  /** Safe for logs and internal metrics; map all failures to unauthorized externally. */
  readonly reason?: NetworkAuthorizationFailure;
  readonly grant?: NetworkGrant;
}

function hasScope(
  scopes: readonly NetworkMcpScope[],
  requiredScopes: readonly NetworkMcpScope[],
): boolean {
  const available = new Set(scopes);
  return requiredScopes.every((scope) => available.has(scope));
}

/** Grants are effective only during their active, unrevoked time window. */
export function isNetworkGrantActive(
  grant: NetworkGrant,
  now: Date = new Date(),
): NetworkAuthorizationFailure | null {
  if (grant.status === "revoked" || grant.revokedAt !== null) {
    return "grant_revoked";
  }

  const nowMs = now.getTime();
  const effectiveMs = Date.parse(grant.effectiveAt);
  if (!Number.isFinite(effectiveMs) || nowMs < effectiveMs) {
    return "grant_not_effective";
  }

  if (grant.expiresAt !== null) {
    const expiresMs = Date.parse(grant.expiresAt);
    if (!Number.isFinite(expiresMs) || nowMs >= expiresMs) {
      return "grant_expired";
    }
  }

  return null;
}

/**
 * Check token scopes and one resource grant together. This intentionally does
 * not infer role hierarchy: callers provide the exact roles for the operation.
 */
export async function authorizeNetworkResource(input: {
  readonly principal: AuthenticatedMcpPrincipal;
  readonly resource: NetworkResourceRef;
  readonly requiredScopes: readonly NetworkMcpScope[];
  readonly allowedRoles?: readonly NetworkGrantRole[];
  readonly grantResolver: ResourceGrantResolver;
  readonly now?: Date;
}): Promise<NetworkAuthorizationDecision> {
  const { principal, resource, requiredScopes, allowedRoles } = input;
  if (!principal.subject.trim() || !principal.clientId.trim()) {
    return { allowed: false, reason: "invalid_principal" };
  }
  if (
    principal.expiresAt !== undefined &&
    (!Number.isFinite(principal.expiresAt) ||
      principal.expiresAt <= (input.now ?? new Date()).getTime())
  ) {
    return { allowed: false, reason: "token_expired" };
  }
  if (!hasScope(principal.scopes, requiredScopes)) {
    return { allowed: false, reason: "scope_missing" };
  }

  const grant = await input.grantResolver.resolveGrant({
    resource,
    subject: principal.subject,
  });
  if (!grant) {
    return { allowed: false, reason: "grant_missing" };
  }
  if (
    grant.subject !== principal.subject ||
    grant.resource.kind !== resource.kind ||
    grant.resource.id !== resource.id
  ) {
    return { allowed: false, reason: "grant_mismatch" };
  }

  const grantFailure = isNetworkGrantActive(grant, input.now);
  if (grantFailure) {
    return { allowed: false, reason: grantFailure };
  }
  if (!hasScope(grant.scopes, requiredScopes)) {
    return { allowed: false, reason: "scope_missing", grant };
  }
  if (allowedRoles && !allowedRoles.includes(grant.role)) {
    return { allowed: false, reason: "role_not_allowed", grant };
  }

  return { allowed: true, grant };
}

const ORGANIZATION_WRITE_ROLES: readonly NetworkGrantRole[] = [
  "owner",
  "steward",
];
const SPACE_WRITE_ROLES: readonly NetworkGrantRole[] = ["manager"];
const COHORT_WRITE_ROLES: readonly NetworkGrantRole[] = ["convener"];

/** The scope required by each authenticated command family. */
export function requiredScopeForNetworkCommand(
  command: NetworkMcpCommand,
): NetworkMcpScope {
  switch (command.resource.kind) {
    case "organization":
      return "organizations:write";
    case "space":
      return "spaces:write";
    case "cohort":
      return "cohorts:write";
  }
}

/** Exact resource roles for command authorization; no implicit role ladder. */
export function allowedRolesForNetworkCommand(
  command: NetworkMcpCommand,
): readonly NetworkGrantRole[] {
  if (command.operation.endsWith(".grant")) {
    return ["owner", "manager", "convener"];
  }
  if (command.resource.kind === "organization") {
    return ORGANIZATION_WRITE_ROLES;
  }
  if (command.resource.kind === "space") {
    return SPACE_WRITE_ROLES;
  }
  return COHORT_WRITE_ROLES;
}

/** Parse and deduplicate a scope list supplied by an OAuth adapter. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- OAuth adapter scope data is validated at this boundary.
export function parseNetworkScopes(value: unknown): readonly NetworkMcpScope[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\s+/u).filter(Boolean)
      : [];
  const parsed = raw.flatMap((scope) => {
    const result = networkMcpScopeSchema.safeParse(scope);
    return result.success ? [result.data] : [];
  });
  return [...new Set(parsed)];
}
