export const QUERY_PROJECTION_CONTRACT_VERSION = "1.0.0" as const;

export const QUERY_PROJECTION_KINDS = [
  "buffalo-now",
  "buffalo-field",
  "project-field",
  "object-inspector",
  "strongest-moves",
  "meaningful-changes",
  "comparison",
  "project-brief",
  "your-work",
  "action-review",
] as const;

export type QueryProjectionKind = (typeof QUERY_PROJECTION_KINDS)[number];
export type ProjectionVersion = `${number}.${number}.${number}`;

export interface PublicProjectionScope {
  readonly kind: "public";
}

export interface WorkingContextProjectionScope {
  readonly kind: "working-context";
  readonly contextId: string;
  readonly retention: "ephemeral";
}

export interface ProjectProjectionScope {
  readonly kind: "project";
  readonly projectId: string;
  readonly retention: "owner-controlled";
}

export type QueryProjectionScope =
  | PublicProjectionScope
  | WorkingContextProjectionScope
  | ProjectProjectionScope;

export interface ProjectionEvidence {
  readonly sourceId: string;
  readonly observedAt: string;
  readonly claimIds?: readonly string[];
}

export interface QueryProjection<
  TKind extends QueryProjectionKind = QueryProjectionKind,
  TData = unknown,
> {
  readonly contractVersion: typeof QUERY_PROJECTION_CONTRACT_VERSION;
  readonly id: `${string}.${string}`;
  readonly kind: TKind;
  readonly version: ProjectionVersion;
  readonly generatedAt: string;
  readonly scope: QueryProjectionScope;
  readonly evidence: readonly ProjectionEvidence[];
  readonly data: TData;
}

const PROJECTION_ID = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/u;
const SEMVER = /^\d+\.\d+\.\d+$/u;
const ROOT_KEYS = new Set([
  "contractVersion",
  "id",
  "kind",
  "version",
  "generatedAt",
  "scope",
  "evidence",
  "data",
]);
const CONTEXTUAL_KINDS = new Set<QueryProjectionKind>([
  "project-field",
  "strongest-moves",
  "project-brief",
]);
const PROJECT_ONLY_KINDS = new Set<QueryProjectionKind>([
  "your-work",
  "action-review",
]);

export class InvalidQueryProjectionError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid Buffalo query projection:\n- ${issues.join("\n- ")}`);
    this.name = "InvalidQueryProjectionError";
    this.issues = issues;
  }
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Runtime validation begins at the untrusted JSON boundary.
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validTimestamp(value: string): boolean {
  return value.includes("T") && !Number.isNaN(Date.parse(value));
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Projection data must reject non-JSON input before it receives a domain type.
function checkSerializable(
  value: unknown,
  path: string,
  issues: string[],
  ancestors: WeakSet<object> = new WeakSet(),
): void {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  ) {
    return;
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) {
      issues.push(`${path} must not contain circular references`);
      return;
    }
    ancestors.add(value);
    value.forEach((entry, index) =>
      checkSerializable(entry, `${path}[${index}]`, issues, ancestors),
    );
    ancestors.delete(value);
    return;
  }
  if (isPlainObject(value)) {
    if (ancestors.has(value)) {
      issues.push(`${path} must not contain circular references`);
      return;
    }
    ancestors.add(value);
    for (const [key, entry] of Object.entries(value)) {
      checkSerializable(entry, `${path}.${key}`, issues, ancestors);
    }
    ancestors.delete(value);
    return;
  }
  issues.push(`${path} must contain only serializable values`);
}

function validateScope(
  kind: QueryProjectionKind,
  scope: Record<string, unknown>,
  issues: string[],
): void {
  const scopeKind = scope["kind"];
  if (
    scopeKind !== "public" &&
    scopeKind !== "working-context" &&
    scopeKind !== "project"
  ) {
    issues.push("scope.kind is not recognized");
    return;
  }

  const expectedKeys =
    scopeKind === "public"
      ? new Set(["kind"])
      : scopeKind === "working-context"
        ? new Set(["kind", "contextId", "retention"])
        : new Set(["kind", "projectId", "retention"]);
  for (const key of Object.keys(scope)) {
    if (!expectedKeys.has(key)) {
      issues.push(`scope.${key} is not allowed for ${scopeKind} scope`);
    }
  }

  if (scopeKind === "working-context") {
    if (typeof scope["contextId"] !== "string" || !scope["contextId"].trim()) {
      issues.push("working-context scope requires contextId");
    }
    if (scope["retention"] !== "ephemeral") {
      issues.push("working-context scope must remain ephemeral");
    }
  }
  if (scopeKind === "project") {
    if (typeof scope["projectId"] !== "string" || !scope["projectId"].trim()) {
      issues.push("Project scope requires projectId");
    }
    if (scope["retention"] !== "owner-controlled") {
      issues.push("Project scope must remain owner-controlled");
    }
  }

  if (CONTEXTUAL_KINDS.has(kind) && scopeKind === "public") {
    issues.push(`${kind} requires working-context or Project scope`);
  }
  if (PROJECT_ONLY_KINDS.has(kind) && scopeKind !== "project") {
    issues.push(`${kind} requires Project scope`);
  }
  if (kind === "buffalo-now" && scopeKind !== "public") {
    issues.push("buffalo-now is public Intelligence, not private context");
  }
  if (kind === "buffalo-field" && scopeKind !== "public") {
    issues.push("buffalo-field is public Intelligence, not private context");
  }
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This is the public parser for untrusted adapter input.
export function validateQueryProjection(value: unknown): readonly string[] {
  const issues: string[] = [];
  checkSerializable(value, "projection", issues);
  if (!isPlainObject(value)) {
    return [...issues, "projection must be a plain object"];
  }
  for (const key of Object.keys(value)) {
    if (!ROOT_KEYS.has(key)) {
      issues.push(`projection.${key} is not an allowed contract field`);
    }
  }
  for (const field of [
    "contractVersion",
    "id",
    "kind",
    "version",
    "generatedAt",
  ] as const) {
    if (typeof value[field] !== "string") {
      issues.push(`projection.${field} must be a string`);
    }
  }
  if (value["contractVersion"] !== QUERY_PROJECTION_CONTRACT_VERSION) {
    issues.push(
      `contractVersion must be ${QUERY_PROJECTION_CONTRACT_VERSION}`,
    );
  }
  if (typeof value["id"] === "string" && !PROJECTION_ID.test(value["id"])) {
    issues.push("projection.id must be a lowercase namespaced identifier");
  }
  if (
    typeof value["version"] === "string" &&
    !SEMVER.test(value["version"])
  ) {
    issues.push("projection.version must use numeric major.minor.patch");
  }
  if (
    typeof value["generatedAt"] === "string" &&
    !validTimestamp(value["generatedAt"])
  ) {
    issues.push("projection.generatedAt must be an ISO timestamp");
  }
  const kind = value["kind"];
  if (
    typeof kind !== "string" ||
    !(QUERY_PROJECTION_KINDS as readonly string[]).includes(kind)
  ) {
    issues.push("projection.kind is not recognized");
  }
  if (!isPlainObject(value["scope"])) {
    issues.push("projection.scope must be a plain object");
  } else if (
    typeof kind === "string" &&
    (QUERY_PROJECTION_KINDS as readonly string[]).includes(kind)
  ) {
    validateScope(kind as QueryProjectionKind, value["scope"], issues);
  }
  const evidence = value["evidence"];
  if (!Array.isArray(evidence)) {
    issues.push("projection.evidence must be an array");
  } else {
    evidence.forEach((entry, index) => {
      if (!isPlainObject(entry)) {
        issues.push(`projection.evidence[${index}] must be a plain object`);
        return;
      }
      if (
        typeof entry["sourceId"] !== "string" ||
        !entry["sourceId"].trim()
      ) {
        issues.push(`projection.evidence[${index}].sourceId is required`);
      }
      if (
        typeof entry["observedAt"] !== "string" ||
        !validTimestamp(entry["observedAt"])
      ) {
        issues.push(
          `projection.evidence[${index}].observedAt must be an ISO timestamp`,
        );
      }
      if (
        entry["claimIds"] !== undefined &&
        (!Array.isArray(entry["claimIds"]) ||
          entry["claimIds"].some((claim) => typeof claim !== "string"))
      ) {
        issues.push(
          `projection.evidence[${index}].claimIds must be an array of strings`,
        );
      }
    });
  }
  if (!("data" in value)) {
    issues.push("projection.data is required");
  }
  return issues;
}

export function defineQueryProjection<
  const TKind extends QueryProjectionKind,
  const TData,
  const TProjection extends QueryProjection<TKind, TData>,
>(projection: TProjection): Readonly<TProjection> {
  const issues = validateQueryProjection(projection);
  if (issues.length > 0) {
    throw new InvalidQueryProjectionError(issues);
  }
  return deepFreeze(projection);
}

function deepFreeze<T>(value: T, seen: WeakSet<object> = new WeakSet()): T {
  if (typeof value !== "object" || value === null || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const nested of Object.values(value)) {
    deepFreeze(nested, seen);
  }
  return Object.freeze(value);
}
