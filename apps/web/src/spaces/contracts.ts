/**
 * Versioned contracts for the Space aggregate.
 *
 * This file is deliberately pure. It does not know about Firebase, routes, or
 * the current 469 compatibility page. A Space is an operator-controlled
 * record anchored to a canonical Place; the Place itself remains owned by the
 * public identity/source layer.
 */

export const SPACE_SCHEMA_VERSION = 1 as const;
export const SPACE_GRANT_SCHEMA_VERSION = 1 as const;
export const SPACE_INVITATION_SCHEMA_VERSION = 1 as const;
export const SPACE_REQUEST_SCHEMA_VERSION = 1 as const;
export const SPACE_REVISION_SCHEMA_VERSION = 1 as const;

export type SpaceSchemaVersion = typeof SPACE_SCHEMA_VERSION;

export type SpaceLifecycle = "draft" | "active" | "paused" | "closed";
export type SpaceCohortRequestMode = "closed" | "invited" | "open";

export type SpaceSubjectKind = "person" | "organization" | "service";

export type SpaceRole = "owner" | "manager" | "service";

export type SpaceGrantStatus = "active" | "revoked" | "expired";

export type SpaceRequestStatus =
  | "requested"
  | "accepted"
  | "declined"
  | "expired"
  | "cancelled";

export type SpaceRequestActorKind = "cohort" | "person" | "organization";

export interface SpaceAuthor {
  readonly kind: "person" | "organization" | "operator";
  readonly id: string;
  readonly label: string;
}

/** A public fact's authority and effective date, kept beside the fact. */
export interface SpaceFieldAttribution {
  readonly field: SpaceAuthoredField;
  readonly author: SpaceAuthor;
  readonly effectiveAt: string;
}

export type SpaceAuthoredField =
  | "displayName"
  | "authoredDescription"
  | "canonicalWebsite"
  | "publicAccessSummary"
  | "publicCapabilities"
  | "publicAvailability"
  | "cohortRequests"
  | "allowedEmbedOrigins";

export interface SpaceCapability {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Optional in drafts; required before the capability is published. */
  readonly author?: SpaceAuthor;
  /** Optional in drafts; required before the capability is published. */
  readonly effectiveAt?: string;
}

export interface SpaceAvailabilityWindow {
  readonly startsAt: string;
  readonly endsAt: string;
  readonly label?: string;
}

export interface SpaceAvailability {
  readonly summary: string;
  readonly timezone?: string;
  readonly windows?: readonly SpaceAvailabilityWindow[];
  /** Optional in drafts; required before availability is published. */
  readonly author?: SpaceAuthor;
  /** Optional in drafts; required before availability is published. */
  readonly effectiveAt?: string;
}

export interface SpaceOperatorAcceptance {
  readonly organizationId: string;
  readonly acceptedBy: SpaceAuthor;
  readonly acceptedAt: string;
}

/**
 * The canonical Space record. `flagship` and `buffaloProjects` intentionally
 * do not exist here. Buffalo Projects may have a bounded integration with a
 * Space, but that relationship is not part of the Space's authority model.
 */
export interface SpaceRecordV1 {
  readonly schemaVersion: SpaceSchemaVersion;
  readonly id: string;
  readonly slug: string;
  readonly displayName: string;
  readonly placeId: string;
  readonly lifecycle: SpaceLifecycle;
  readonly operatorOrganizationIds: readonly string[];
  readonly authoredDescription: string | null;
  readonly canonicalWebsite: string | null;
  readonly publicAccessSummary: string | null;
  readonly publicCapabilities: readonly SpaceCapability[];
  readonly publicAvailability: SpaceAvailability | null;
  readonly cohortRequests: SpaceCohortRequestMode;
  readonly allowedEmbedOrigins: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly revision: number;
  /** Explicit acceptance is separate from merely listing an operator id. */
  readonly operatorAcceptances?: readonly SpaceOperatorAcceptance[];
  /** Field-level authorship is retained for source and correction displays. */
  readonly fieldAttributions?: readonly SpaceFieldAttribution[];
}

export interface SpaceGrantV1 {
  readonly schemaVersion: typeof SPACE_GRANT_SCHEMA_VERSION;
  readonly id: string;
  readonly spaceId: string;
  readonly subjectId: string;
  readonly subjectKind: SpaceSubjectKind;
  readonly role: SpaceRole;
  readonly status: SpaceGrantStatus;
  readonly issuedBy: SpaceAuthor;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly expiresAt: string | null;
  readonly revokedAt?: string | null;
}

export interface SpaceInvitationV1 {
  readonly schemaVersion: typeof SPACE_INVITATION_SCHEMA_VERSION;
  readonly id: string;
  readonly spaceId: string;
  readonly intendedRole: SpaceRole;
  readonly invitedAddress: string | null;
  readonly tokenHash: string;
  readonly inviterId: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly acceptedSubjectId: string | null;
  readonly status: "pending" | "accepted" | "expired" | "revoked";
}

/**
 * A Space request contains only the minimum context an operator needs to
 * decide. It never embeds a Cohort roster, meeting URL, or private work.
 */
export interface SpaceUseRequestV1 {
  readonly schemaVersion: typeof SPACE_REQUEST_SCHEMA_VERSION;
  readonly id: string;
  readonly spaceId: string;
  readonly requesterId: string;
  readonly requesterKind: SpaceRequestActorKind;
  readonly requestedStartsAt: string;
  readonly requestedEndsAt: string;
  readonly approximateGroupSize: number;
  readonly purposeSummary: string;
  readonly accessNeeds: string | null;
  readonly equipmentNeeds: string | null;
  readonly contact: string;
  readonly status: SpaceRequestStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly expiresAt: string | null;
  readonly operatorResponse: string | null;
  readonly conditions: string | null;
}

export interface SpaceRevisionV1 {
  readonly schemaVersion: typeof SPACE_REVISION_SCHEMA_VERSION;
  readonly id: string;
  readonly spaceId: string;
  readonly revision: number;
  readonly actor: SpaceAuthor;
  readonly reason: string;
  readonly changedFields: readonly string[];
  readonly requestId: string | null;
  readonly sourceIds: readonly string[];
  readonly createdAt: string;
}

export interface SpaceMutationContext {
  readonly actor: SpaceAuthor;
  readonly expectedRevision: number;
  readonly requestId?: string;
  readonly reason?: string;
  readonly now?: string;
}

export interface SpaceCreateContext {
  readonly actor: SpaceAuthor;
  readonly requestId?: string;
  readonly reason?: string;
  readonly now?: string;
}

export interface SpaceRequestDecisionContext {
  readonly actor: SpaceAuthor;
  /** Optimistic precondition for the request document itself. */
  readonly expectedRequestUpdatedAt?: string;
  readonly now?: string;
  readonly response?: string | null;
  readonly conditions?: string | null;
}

export class InvalidSpaceRecordError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid Space record:\n- ${issues.join("\n- ")}`);
    this.name = "InvalidSpaceRecordError";
    this.issues = issues;
  }
}

export class InvalidSpaceGrantError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid Space grant:\n- ${issues.join("\n- ")}`);
    this.name = "InvalidSpaceGrantError";
    this.issues = issues;
  }
}

export class InvalidSpaceRequestError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid Space use request:\n- ${issues.join("\n- ")}`);
    this.name = "InvalidSpaceRequestError";
    this.issues = issues;
  }
}

const SPACE_LIFECYCLES = new Set<SpaceLifecycle>([
  "draft",
  "active",
  "paused",
  "closed",
]);
const REQUEST_MODES = new Set<SpaceCohortRequestMode>([
  "closed",
  "invited",
  "open",
]);
const SUBJECT_KINDS = new Set<SpaceSubjectKind>([
  "person",
  "organization",
  "service",
]);
const SPACE_ROLES = new Set<SpaceRole>(["owner", "manager", "service"]);
const GRANT_STATUSES = new Set<SpaceGrantStatus>([
  "active",
  "revoked",
  "expired",
]);
const REQUEST_STATUSES = new Set<SpaceRequestStatus>([
  "requested",
  "accepted",
  "declined",
  "expired",
  "cancelled",
]);
const REQUEST_ACTOR_KINDS = new Set<SpaceRequestActorKind>([
  "cohort",
  "person",
  "organization",
]);
const SPACE_AUTHORED_FIELDS = new Set<SpaceAuthoredField>([
  "displayName",
  "authoredDescription",
  "canonicalWebsite",
  "publicAccessSummary",
  "publicCapabilities",
  "publicAvailability",
  "cohortRequests",
  "allowedEmbedOrigins",
]);

const SPACE_KEYS = new Set([
  "schemaVersion",
  "id",
  "slug",
  "displayName",
  "placeId",
  "lifecycle",
  "operatorOrganizationIds",
  "authoredDescription",
  "canonicalWebsite",
  "publicAccessSummary",
  "publicCapabilities",
  "publicAvailability",
  "cohortRequests",
  "allowedEmbedOrigins",
  "createdAt",
  "updatedAt",
  "revision",
  "operatorAcceptances",
  "fieldAttributions",
]);

const AUTHOR_KEYS = new Set(["kind", "id", "label"]);
const CAPABILITY_KEYS = new Set([
  "id",
  "name",
  "description",
  "author",
  "effectiveAt",
]);
const AVAILABILITY_KEYS = new Set([
  "summary",
  "timezone",
  "windows",
  "author",
  "effectiveAt",
]);
const AVAILABILITY_WINDOW_KEYS = new Set(["startsAt", "endsAt", "label"]);
const ACCEPTANCE_KEYS = new Set(["organizationId", "acceptedBy", "acceptedAt"]);
const ATTRIBUTION_KEYS = new Set(["field", "author", "effectiveAt"]);

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows untrusted contract input before field access.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows untrusted contract input to a validated string.
function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows untrusted contract input to a validated timestamp.
function isoTimestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.includes("T") &&
    Number.isFinite(Date.parse(value))
  );
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows untrusted contract input to a validated URL.
function validUrl(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows untrusted contract input to a validated slug.
function validSlug(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 120 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(value)
  );
}

function checkKeys(
  value: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  path: string,
  issues: string[],
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      issues.push(`${path}.${key} is not an allowed contract field`);
    }
  }
}

function validateAuthor(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This validator owns the untrusted nested contract boundary.
  value: unknown,
  path: string,
  issues: string[],
): value is SpaceAuthor {
  if (!isRecord(value)) {
    issues.push(`${path} must be a plain object`);
    return false;
  }
  checkKeys(value, AUTHOR_KEYS, path, issues);
  if (
    value["kind"] !== "person" &&
    value["kind"] !== "organization" &&
    value["kind"] !== "operator"
  ) {
    issues.push(`${path}.kind is not recognized`);
  }
  for (const field of ["id", "label"] as const) {
    if (!nonEmptyString(value[field])) {
      issues.push(`${path}.${field} must be a non-empty string`);
    }
  }
  return true;
}

function validateCapability(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This validator owns the untrusted nested contract boundary.
  value: unknown,
  index: number,
  issues: string[],
): value is SpaceCapability {
  const path = `publicCapabilities[${index}]`;
  if (!isRecord(value)) {
    issues.push(`${path} must be a plain object`);
    return false;
  }
  checkKeys(value, CAPABILITY_KEYS, path, issues);
  for (const field of ["id", "name", "description"] as const) {
    if (!nonEmptyString(value[field])) {
      issues.push(`${path}.${field} must be a non-empty string`);
    }
  }
  if (value["author"] !== undefined) {
    validateAuthor(value["author"], `${path}.author`, issues);
  }
  if (
    value["effectiveAt"] !== undefined &&
    !isoTimestamp(value["effectiveAt"])
  ) {
    issues.push(`${path}.effectiveAt must be an ISO timestamp`);
  }
  return true;
}

function validateAvailability(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This validator owns the untrusted nested contract boundary.
  value: unknown,
  issues: string[],
): value is SpaceAvailability {
  if (!isRecord(value)) {
    issues.push("publicAvailability must be a plain object or null");
    return false;
  }
  checkKeys(value, AVAILABILITY_KEYS, "publicAvailability", issues);
  if (!nonEmptyString(value["summary"])) {
    issues.push("publicAvailability.summary must be a non-empty string");
  }
  if (
    value["timezone"] !== undefined &&
    (typeof value["timezone"] !== "string" || !value["timezone"].trim())
  ) {
    issues.push("publicAvailability.timezone must be a non-empty string");
  }
  if (value["windows"] !== undefined) {
    if (!Array.isArray(value["windows"])) {
      issues.push("publicAvailability.windows must be an array");
    } else {
      value["windows"].forEach((window, index) => {
        const path = `publicAvailability.windows[${index}]`;
        if (!isRecord(window)) {
          issues.push(`${path} must be a plain object`);
          return;
        }
        checkKeys(window, AVAILABILITY_WINDOW_KEYS, path, issues);
        if (!isoTimestamp(window["startsAt"])) {
          issues.push(`${path}.startsAt must be an ISO timestamp`);
        }
        if (!isoTimestamp(window["endsAt"])) {
          issues.push(`${path}.endsAt must be an ISO timestamp`);
        }
        if (
          isoTimestamp(window["startsAt"]) &&
          isoTimestamp(window["endsAt"]) &&
          Date.parse(window["endsAt"]) <= Date.parse(window["startsAt"])
        ) {
          issues.push(`${path} must end after it starts`);
        }
        if (window["label"] !== undefined && !nonEmptyString(window["label"])) {
          issues.push(`${path}.label must be a non-empty string`);
        }
      });
    }
  }
  if (value["author"] !== undefined) {
    validateAuthor(value["author"], "publicAvailability.author", issues);
  }
  if (
    value["effectiveAt"] !== undefined &&
    !isoTimestamp(value["effectiveAt"])
  ) {
    issues.push("publicAvailability.effectiveAt must be an ISO timestamp");
  }
  return true;
}

function validateAcceptances(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This validator owns the untrusted nested contract boundary.
  value: unknown,
  issues: string[],
): value is readonly SpaceOperatorAcceptance[] {
  if (!Array.isArray(value)) {
    issues.push("operatorAcceptances must be an array");
    return false;
  }
  const organizations = new Set<string>();
  value.forEach((entry, index) => {
    const path = `operatorAcceptances[${index}]`;
    if (!isRecord(entry)) {
      issues.push(`${path} must be a plain object`);
      return;
    }
    checkKeys(entry, ACCEPTANCE_KEYS, path, issues);
    if (!nonEmptyString(entry["organizationId"])) {
      issues.push(`${path}.organizationId must be a non-empty string`);
    } else if (organizations.has(entry["organizationId"])) {
      issues.push(`${path}.organizationId must be unique`);
    } else {
      organizations.add(entry["organizationId"]);
    }
    validateAuthor(entry["acceptedBy"], `${path}.acceptedBy`, issues);
    if (!isoTimestamp(entry["acceptedAt"])) {
      issues.push(`${path}.acceptedAt must be an ISO timestamp`);
    }
  });
  return true;
}

function validateAttributions(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This validator owns the untrusted nested contract boundary.
  value: unknown,
  issues: string[],
): value is readonly SpaceFieldAttribution[] {
  if (!Array.isArray(value)) {
    issues.push("fieldAttributions must be an array");
    return false;
  }
  const fields = new Set<string>();
  value.forEach((entry, index) => {
    const path = `fieldAttributions[${index}]`;
    if (!isRecord(entry)) {
      issues.push(`${path} must be a plain object`);
      return;
    }
    checkKeys(entry, ATTRIBUTION_KEYS, path, issues);
    const field = entry["field"];
    if (
      typeof field !== "string" ||
      !SPACE_AUTHORED_FIELDS.has(field as SpaceAuthoredField)
    ) {
      issues.push(`${path}.field is not recognized`);
    } else if (fields.has(field)) {
      issues.push(`${path}.field must be unique`);
    } else {
      fields.add(field);
    }
    validateAuthor(entry["author"], `${path}.author`, issues);
    if (!isoTimestamp(entry["effectiveAt"])) {
      issues.push(`${path}.effectiveAt must be an ISO timestamp`);
    }
  });
  return true;
}

/** Return every contract violation without throwing at an untrusted boundary. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This validator is the public boundary for untrusted Space records.
export function validateSpaceRecord(value: unknown): readonly string[] {
  const issues: string[] = [];
  if (!isRecord(value)) {
    return ["Space record must be a plain object"];
  }
  checkKeys(value, SPACE_KEYS, "space", issues);
  if (value["schemaVersion"] !== SPACE_SCHEMA_VERSION) {
    issues.push(`schemaVersion must be ${SPACE_SCHEMA_VERSION}`);
  }
  for (const field of ["id", "displayName", "placeId"] as const) {
    if (!nonEmptyString(value[field])) {
      issues.push(`${field} must be a non-empty string`);
    }
  }
  if (!validSlug(value["slug"])) {
    issues.push(
      "slug must contain lowercase letters, numbers, and hyphens only",
    );
  }
  if (!SPACE_LIFECYCLES.has(value["lifecycle"] as SpaceLifecycle)) {
    issues.push("lifecycle is not recognized");
  }
  if (
    !Array.isArray(value["operatorOrganizationIds"]) ||
    value["operatorOrganizationIds"].some((id) => !nonEmptyString(id))
  ) {
    issues.push(
      "operatorOrganizationIds must be an array of non-empty strings",
    );
  } else if (
    new Set(value["operatorOrganizationIds"]).size !==
    value["operatorOrganizationIds"].length
  ) {
    issues.push("operatorOrganizationIds must not contain duplicates");
  }
  for (const field of ["authoredDescription", "publicAccessSummary"] as const) {
    if (value[field] !== null && !nonEmptyString(value[field])) {
      issues.push(`${field} must be a non-empty string or null`);
    }
  }
  if (
    value["canonicalWebsite"] !== null &&
    !validUrl(value["canonicalWebsite"])
  ) {
    issues.push("canonicalWebsite must be an HTTP(S) URL or null");
  }
  if (!Array.isArray(value["publicCapabilities"])) {
    issues.push("publicCapabilities must be an array");
  } else {
    value["publicCapabilities"].forEach((capability, index) =>
      validateCapability(capability, index, issues),
    );
  }
  if (value["publicAvailability"] !== null) {
    validateAvailability(value["publicAvailability"], issues);
  }
  if (!REQUEST_MODES.has(value["cohortRequests"] as SpaceCohortRequestMode)) {
    issues.push("cohortRequests is not recognized");
  }
  if (
    !Array.isArray(value["allowedEmbedOrigins"]) ||
    value["allowedEmbedOrigins"].some((origin) => !validUrl(origin))
  ) {
    issues.push("allowedEmbedOrigins must be an array of HTTP(S) origins");
  } else {
    const origins = value["allowedEmbedOrigins"] as readonly string[];
    if (new Set(origins).size !== origins.length) {
      issues.push("allowedEmbedOrigins must not contain duplicates");
    }
    origins.forEach((origin, index) => {
      try {
        const parsed = new URL(origin);
        if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
          issues.push(
            `allowedEmbedOrigins[${index}] must be an origin without a path`,
          );
        }
      } catch {
        // The URL check above reports the useful error.
      }
    });
  }
  for (const field of ["createdAt", "updatedAt"] as const) {
    if (!isoTimestamp(value[field])) {
      issues.push(`${field} must be an ISO timestamp`);
    }
  }
  if (
    !Number.isInteger(value["revision"]) ||
    (value["revision"] as number) < 1
  ) {
    issues.push("revision must be a positive integer");
  }
  if (value["operatorAcceptances"] !== undefined) {
    validateAcceptances(value["operatorAcceptances"], issues);
  }
  if (value["fieldAttributions"] !== undefined) {
    validateAttributions(value["fieldAttributions"], issues);
  }
  return issues;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This guard narrows untrusted input to a validated Space record.
export function isSpaceRecord(value: unknown): value is SpaceRecordV1 {
  return validateSpaceRecord(value).length === 0;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseSpaceRecord(value: unknown): SpaceRecordV1 {
  const issues = validateSpaceRecord(value);
  if (issues.length > 0) {
    throw new InvalidSpaceRecordError(issues);
  }
  return deepFreeze(value as SpaceRecordV1);
}

/** Define and freeze a trusted in-process Space record. */
export function defineSpaceRecord(
  value: SpaceRecordV1,
): Readonly<SpaceRecordV1> {
  return parseSpaceRecord(value);
}

const GRANT_KEYS = new Set([
  "schemaVersion",
  "id",
  "spaceId",
  "subjectId",
  "subjectKind",
  "role",
  "status",
  "issuedBy",
  "createdAt",
  "updatedAt",
  "expiresAt",
  "revokedAt",
]);

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This validator is the public boundary for untrusted Space grants.
export function validateSpaceGrant(value: unknown): readonly string[] {
  const issues: string[] = [];
  if (!isRecord(value)) {
    return ["Space grant must be a plain object"];
  }
  checkKeys(value, GRANT_KEYS, "grant", issues);
  if (value["schemaVersion"] !== SPACE_GRANT_SCHEMA_VERSION) {
    issues.push(`schemaVersion must be ${SPACE_GRANT_SCHEMA_VERSION}`);
  }
  for (const field of ["id", "spaceId", "subjectId"] as const) {
    if (!nonEmptyString(value[field])) {
      issues.push(`grant.${field} must be a non-empty string`);
    }
  }
  if (!SUBJECT_KINDS.has(value["subjectKind"] as SpaceSubjectKind)) {
    issues.push("grant.subjectKind is not recognized");
  }
  if (!SPACE_ROLES.has(value["role"] as SpaceRole)) {
    issues.push("grant.role is not recognized");
  }
  if (!GRANT_STATUSES.has(value["status"] as SpaceGrantStatus)) {
    issues.push("grant.status is not recognized");
  }
  validateAuthor(value["issuedBy"], "grant.issuedBy", issues);
  for (const field of ["createdAt", "updatedAt"] as const) {
    if (!isoTimestamp(value[field])) {
      issues.push(`grant.${field} must be an ISO timestamp`);
    }
  }
  if (value["expiresAt"] !== null && !isoTimestamp(value["expiresAt"])) {
    issues.push("grant.expiresAt must be an ISO timestamp or null");
  }
  if (
    value["revokedAt"] !== undefined &&
    value["revokedAt"] !== null &&
    !isoTimestamp(value["revokedAt"])
  ) {
    issues.push("grant.revokedAt must be an ISO timestamp or null");
  }
  return issues;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseSpaceGrant(value: unknown): SpaceGrantV1 {
  const issues = validateSpaceGrant(value);
  if (issues.length > 0) {
    throw new InvalidSpaceGrantError(issues);
  }
  return deepFreeze(value as SpaceGrantV1);
}

const REQUEST_KEYS = new Set([
  "schemaVersion",
  "id",
  "spaceId",
  "requesterId",
  "requesterKind",
  "requestedStartsAt",
  "requestedEndsAt",
  "approximateGroupSize",
  "purposeSummary",
  "accessNeeds",
  "equipmentNeeds",
  "contact",
  "status",
  "createdAt",
  "updatedAt",
  "expiresAt",
  "operatorResponse",
  "conditions",
]);

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This validator is the public boundary for untrusted Space-use requests.
export function validateSpaceUseRequest(value: unknown): readonly string[] {
  const issues: string[] = [];
  if (!isRecord(value)) {
    return ["Space use request must be a plain object"];
  }
  checkKeys(value, REQUEST_KEYS, "request", issues);
  if (value["schemaVersion"] !== SPACE_REQUEST_SCHEMA_VERSION) {
    issues.push(`schemaVersion must be ${SPACE_REQUEST_SCHEMA_VERSION}`);
  }
  for (const field of [
    "id",
    "spaceId",
    "requesterId",
    "purposeSummary",
    "contact",
  ] as const) {
    if (!nonEmptyString(value[field])) {
      issues.push(`request.${field} must be a non-empty string`);
    }
  }
  if (
    !REQUEST_ACTOR_KINDS.has(value["requesterKind"] as SpaceRequestActorKind)
  ) {
    issues.push("request.requesterKind is not recognized");
  }
  for (const field of ["requestedStartsAt", "requestedEndsAt"] as const) {
    if (!isoTimestamp(value[field])) {
      issues.push(`request.${field} must be an ISO timestamp`);
    }
  }
  if (
    isoTimestamp(value["requestedStartsAt"]) &&
    isoTimestamp(value["requestedEndsAt"]) &&
    Date.parse(value["requestedEndsAt"]) <=
      Date.parse(value["requestedStartsAt"])
  ) {
    issues.push("request must end after it starts");
  }
  if (
    !Number.isInteger(value["approximateGroupSize"]) ||
    (value["approximateGroupSize"] as number) <= 0
  ) {
    issues.push("request.approximateGroupSize must be a positive integer");
  }
  for (const field of [
    "accessNeeds",
    "equipmentNeeds",
    "operatorResponse",
    "conditions",
  ] as const) {
    if (value[field] !== null && !nonEmptyString(value[field])) {
      issues.push(`request.${field} must be a non-empty string or null`);
    }
  }
  if (!REQUEST_STATUSES.has(value["status"] as SpaceRequestStatus)) {
    issues.push("request.status is not recognized");
  }
  for (const field of ["createdAt", "updatedAt"] as const) {
    if (!isoTimestamp(value[field])) {
      issues.push(`request.${field} must be an ISO timestamp`);
    }
  }
  if (value["expiresAt"] !== null && !isoTimestamp(value["expiresAt"])) {
    issues.push("request.expiresAt must be an ISO timestamp or null");
  }
  return issues;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This parser validates untrusted contract input before it receives a domain type.
export function parseSpaceUseRequest(value: unknown): SpaceUseRequestV1 {
  const issues = validateSpaceUseRequest(value);
  if (issues.length > 0) {
    throw new InvalidSpaceRequestError(issues);
  }
  return deepFreeze(value as SpaceUseRequestV1);
}

function deepFreeze<T>(value: T, seen: WeakSet<object> = new WeakSet()): T {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const nested of Object.values(value as Record<string, unknown>)) {
    deepFreeze(nested, seen);
  }
  return Object.freeze(value);
}
