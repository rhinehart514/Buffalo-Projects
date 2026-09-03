import type {
  AuthorityKind,
  ContractId,
  ContractVersion,
  RendererDefinition,
  SurfaceFamily as ContractSurfaceFamily,
  SurfaceState as ContractSurfaceState,
} from "@buffalo/module-contracts";

export type {
  AuthorityKind,
  ContractId,
  ContractVersion,
  RendererDefinition,
} from "@buffalo/module-contracts";

export type SurfaceFamily = ContractSurfaceFamily;
export type SurfaceState = ContractSurfaceState;

/** The only renderer values a surface adapter may receive from this package. */
export interface SelectedRenderer {
  id: ContractId;
  version: ContractVersion;
  description: string;
  reference: string;
}

/** JSON data may be carried through a projection, but is never interpreted here. */
export type SerializableValue =
  | null
  | boolean
  | number
  | string
  | readonly SerializableValue[]
  | { readonly [key: string]: SerializableValue };

export type ProjectionData = Readonly<Record<string, SerializableValue>>;

/** Source attribution is mandatory even when the source only supports a partial claim. */
export interface SourceSlot {
  id: string;
  label: string;
  url: string;
}

/** Observation time is the time the source-backed fact was observed, not render time. */
export interface ObservationSlot {
  observedAt: string;
}

/** Uncertainty is explicit and intentionally not reduced to a boolean confidence flag. */
export interface UncertaintySlot {
  level: string;
  note?: string;
}

/** Authority identifies who owns the claim, decision, work, or permitted operation. */
export interface AuthoritySlot {
  kind: AuthorityKind | "host" | "collaborator";
  id: string;
  label: string;
}

/** A renderer can show a safe handoff, review step, or explicit lack of an action. */
export interface NextActionSlot {
  id: string;
  label: string;
  href?: string | null;
}

export interface RequiredSurfaceSlots {
  source: SourceSlot;
  observation: ObservationSlot;
  uncertainty: UncertaintySlot;
  authority: AuthoritySlot;
  nextAction: NextActionSlot;
}

export type ProjectionPermissionStatus =
  | "granted"
  | "denied"
  | "missing"
  | "expired";

/**
 * Permission is input authority, not a renderer capability. The runtime accepts
 * all states so invalid inputs can fail closed instead of being represented by
 * an unsafe cast at a call site.
 */
export interface ProjectionPermission {
  status: ProjectionPermissionStatus;
  purpose?: string;
  subject?: string;
}

export interface GrantedProjectionPermission extends ProjectionPermission {
  status: "granted";
  purpose: string;
  subject: string;
}

/**
 * A normalized projection is already selected from an owning domain and has
 * already crossed that domain's authorization boundary. This package validates
 * the boundary again before compiling so missing evidence never becomes a
 * partially-rendered result.
 */
export interface SurfaceProjectionInput {
  id: string;
  recordType: ContractId;
  state: SurfaceState;
  allowedSurfaces: readonly SurfaceFamily[];
  /** Prevent a broad renderer from downgrading a deep record to a smaller view. */
  minimumSurface?: SurfaceFamily;
  source: SourceSlot;
  observation: ObservationSlot;
  uncertainty: UncertaintySlot;
  authority: AuthoritySlot;
  nextAction: NextActionSlot;
  permission: ProjectionPermission;
  data?: ProjectionData;
}

export const SURFACE_FAMILIES: readonly SurfaceFamily[] = [
  "start",
  "explore",
  "object",
  "work",
] as const;

export const SURFACE_STATES: readonly SurfaceState[] = [
  "first_use",
  "return",
  "supervisory",
] as const;

const SURFACE_RANK: Readonly<Record<SurfaceFamily, number>> = {
  start: 0,
  explore: 1,
  object: 2,
  work: 3,
};

const CONTRACT_ID_PATTERN = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/u;
const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/u;
const REFERENCE_PATTERN = /^[a-zA-Z0-9_./-]+#[a-zA-Z_$][a-zA-Z0-9_$]*$/u;
const AUTHORITY_KINDS = new Set<string>([
  "person",
  "organization",
  "project_owner",
  "source_owner",
  "decision_owner",
  "operator",
  "host",
  "collaborator",
]);
const SURFACE_FAMILY_SET = new Set<string>(SURFACE_FAMILIES);
const SURFACE_STATE_SET = new Set<string>(SURFACE_STATES);

const RENDERER_KEYS = new Set([
  "id",
  "version",
  "description",
  "records",
  "surfaces",
  "states",
  "renderer",
]);

export type SurfaceFailureCode =
  | "invalid_projection"
  | "missing_permission"
  | "permission_denied"
  | "permission_expired"
  | "missing_source"
  | "missing_observation"
  | "missing_uncertainty"
  | "missing_authority"
  | "missing_next_action"
  | "no_compatible_renderer";

export interface SurfaceFailure {
  ok: false;
  code: SurfaceFailureCode;
  message: string;
}

export type SurfaceSelectionResult =
  | {
      ok: true;
      surface: SurfaceFamily;
      renderer: SelectedRenderer;
    }
  | SurfaceFailure;

export interface CompiledSurface {
  /** The smallest allowed family that has an authored compatible renderer. */
  surface: SurfaceFamily;
  state: SurfaceState;
  renderer: SelectedRenderer;
  projection: {
    id: string;
    recordType: ContractId;
    data?: ProjectionData;
  };
  slots: RequiredSurfaceSlots;
}

export type SurfaceCompilationResult =
  | { ok: true; value: CompiledSurface }
  | SurfaceFailure;

export class InvalidRendererDescriptorError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid authored renderer descriptor:\n- ${issues.join("\n- ")}`);
    this.name = "InvalidRendererDescriptorError";
    this.issues = issues;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function nonEmptyString(value: unknown): value is string {
  return isString(value) && value.trim().length > 0;
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isSerializableRecord(
  value: SerializableValue,
): value is { readonly [key: string]: SerializableValue } {
  return isPlainRecord(value);
}

function uniqueStrings(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function checkSerializable<T>(
  value: T,
  path: string,
  issues: string[],
  active: WeakSet<object> = new WeakSet(),
): void {
  if (
    value === null ||
    isString(value) ||
    isBoolean(value) ||
    isFiniteNumber(value)
  ) {
    return;
  }

  if (!isRecord(value)) {
    const typeName = Object.prototype.toString
      .call(value)
      .slice(8, -1)
      .toLowerCase();
    issues.push(`${path} contains a non-serializable ${typeName}`);
    return;
  }

  if (active.has(value)) {
    issues.push(`${path} contains a cyclic value`);
    return;
  }
  active.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      checkSerializable(item, `${path}[${index}]`, issues, active),
    );
  } else if (!isPlainRecord(value)) {
    issues.push(`${path} must contain only plain serializable objects`);
  } else {
    for (const [key, item] of Object.entries(value)) {
      checkSerializable(item, `${path}.${key}`, issues, active);
    }
  }

  active.delete(value);
}

function cloneSerializable(value: ProjectionData): ProjectionData;
function cloneSerializable(value: SerializableValue): SerializableValue;
function cloneSerializable(value: SerializableValue): SerializableValue {
  if (Array.isArray(value)) {
    return Object.freeze(value.map(cloneSerializable));
  }
  if (isSerializableRecord(value)) {
    const clone: Record<string, SerializableValue> = {};
    for (const [key, item] of Object.entries(value)) {
      clone[key] = cloneSerializable(item);
    }
    return Object.freeze(clone);
  }
  return value;
}

/** Validate and freeze-clone domain data before it crosses into a surface projection. */
export function parseSerializableValue<T>(value: T): SerializableValue {
  const issues: string[] = [];
  checkSerializable(value, "value", issues);
  if (issues.length > 0) {
    throw new TypeError(`Value is not serializable:\n- ${issues.join("\n- ")}`);
  }
  // SAFETY: checkSerializable accepted every nested value before the recursive clone.
  const serializable = value as SerializableValue;
  return cloneSerializable(serializable);
}

function cloneRendererDescriptor(
  descriptor: RendererDefinition,
): RendererDefinition {
  return Object.freeze({
    id: descriptor.id,
    version: descriptor.version,
    description: descriptor.description,
    records: Object.freeze([...descriptor.records]),
    surfaces: Object.freeze([...descriptor.surfaces]),
    states: Object.freeze([...descriptor.states]),
    renderer: descriptor.renderer,
  });
}

function selectedRenderer(descriptor: RendererDefinition): SelectedRenderer {
  return Object.freeze({
    id: descriptor.id,
    version: descriptor.version,
    description: descriptor.description,
    reference: descriptor.renderer,
  });
}

function checkContractId(
  label: string,
  value: unknown,
  issues: string[],
): value is ContractId {
  if (typeof value !== "string" || !CONTRACT_ID_PATTERN.test(value)) {
    issues.push(`${label} must be a lowercase namespaced contract id`);
    return false;
  }
  return true;
}

function checkStringArray(
  label: string,
  value: unknown,
  issues: string[],
): value is readonly string[] {
  if (!Array.isArray(value) || value.some((item) => !isString(item))) {
    issues.push(`${label} must be an array of strings`);
    return false;
  }
  if (value.length === 0) {
    issues.push(`${label} must not be empty`);
  }
  if (!uniqueStrings(value)) {
    issues.push(`${label} must not contain duplicates`);
  }
  return true;
}

/** Validate one inert renderer descriptor before it enters a registry. */
function validateRendererDescriptor<T>(descriptor: T): readonly string[] {
  const issues: string[] = [];
  if (!isPlainRecord(descriptor)) {
    return ["descriptor must be a plain serializable object"];
  }

  for (const key of Object.keys(descriptor)) {
    if (!RENDERER_KEYS.has(key)) {
      issues.push(`descriptor.${key} is not an allowed renderer field`);
    }
  }
  checkSerializable(descriptor, "descriptor", issues);

  checkContractId("descriptor.id", descriptor["id"], issues);
  if (
    !nonEmptyString(descriptor["version"]) ||
    !SEMVER_PATTERN.test(String(descriptor["version"]))
  ) {
    issues.push(
      "descriptor.version must use a numeric major.minor.patch version",
    );
  }
  if (!nonEmptyString(descriptor["description"])) {
    issues.push("descriptor.description must not be empty");
  }
  const records = checkStringArray(
    "descriptor.records",
    descriptor["records"],
    issues,
  )
    ? (descriptor["records"] as readonly string[])
    : [];
  for (const record of records) {
    checkContractId("descriptor.records entry", record, issues);
  }

  const surfaces = descriptor["surfaces"];
  if (
    !Array.isArray(surfaces) ||
    surfaces.some((item) => !SURFACE_FAMILY_SET.has(String(item)))
  ) {
    issues.push(
      "descriptor.surfaces must contain only Start, Explore, Object, or Work families",
    );
  } else {
    if (surfaces.length === 0) {
      issues.push("descriptor.surfaces must not be empty");
    }
    if (!uniqueStrings(surfaces as string[])) {
      issues.push("descriptor.surfaces must not contain duplicates");
    }
  }

  const states = descriptor["states"];
  if (
    !Array.isArray(states) ||
    states.some((item) => !SURFACE_STATE_SET.has(String(item)))
  ) {
    issues.push(
      "descriptor.states must contain only first_use, return, or supervisory",
    );
  } else {
    if (states.length === 0) {
      issues.push("descriptor.states must not be empty");
    }
    if (!uniqueStrings(states as string[])) {
      issues.push("descriptor.states must not contain duplicates");
    }
  }

  if (
    !nonEmptyString(descriptor["renderer"]) ||
    !REFERENCE_PATTERN.test(String(descriptor["renderer"]))
  ) {
    issues.push(
      "descriptor.renderer must be a module path and named export reference",
    );
  }

  return issues;
}

function checkIsoTimestamp(
  value: unknown,
  label: string,
  issues: string[],
): value is string {
  if (!nonEmptyString(value) || Number.isNaN(new Date(value).getTime())) {
    issues.push(`${label} must be a valid observation timestamp`);
    return false;
  }
  return true;
}

function safeHref<T>(value: T): boolean {
  if (value === undefined || value === null) {
    return true;
  }
  if (!isString(value) || !value.trim()) {
    return false;
  }
  if (value.startsWith("/") && !value.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

function validateProjection<T>(
  projection: T,
): readonly { code: SurfaceFailureCode; message: string }[] {
  const issues: { code: SurfaceFailureCode; message: string }[] = [];
  if (!isPlainRecord(projection)) {
    return [
      {
        code: "invalid_projection",
        message: "Projection must be a normalized plain object.",
      },
    ];
  }

  if (!nonEmptyString(projection["id"])) {
    issues.push({
      code: "invalid_projection",
      message: "Projection identity is required.",
    });
  }
  if (
    !isString(projection["recordType"]) ||
    !CONTRACT_ID_PATTERN.test(projection["recordType"])
  ) {
    issues.push({
      code: "invalid_projection",
      message:
        "Projection record type must be a lowercase namespaced contract id.",
    });
  }
  if (!SURFACE_STATE_SET.has(String(projection["state"]))) {
    issues.push({
      code: "invalid_projection",
      message: "Projection state is not a supported surface state.",
    });
  }

  const allowedSurfaces = projection["allowedSurfaces"];
  if (
    !Array.isArray(allowedSurfaces) ||
    allowedSurfaces.length === 0 ||
    allowedSurfaces.some((surface) => !SURFACE_FAMILY_SET.has(String(surface)))
  ) {
    issues.push({
      code: "invalid_projection",
      message: "Projection must allow at least one supported surface family.",
    });
  }
  if (
    projection["minimumSurface"] !== undefined &&
    !SURFACE_FAMILY_SET.has(String(projection["minimumSurface"]))
  ) {
    issues.push({
      code: "invalid_projection",
      message: "Projection minimum surface is not supported.",
    });
  }

  const permission = projection["permission"];
  if (!isPlainRecord(permission) || permission["status"] === undefined) {
    issues.push({
      code: "missing_permission",
      message: "A granted projection permission is required.",
    });
  } else if (permission["status"] !== "granted") {
    const code: SurfaceFailureCode =
      permission["status"] === "expired"
        ? "permission_expired"
        : "permission_denied";
    issues.push({
      code,
      message: "Projection permission is not granted for this compilation.",
    });
  } else if (
    !nonEmptyString(permission["purpose"]) ||
    !nonEmptyString(permission["subject"])
  ) {
    issues.push({
      code: "missing_permission",
      message: "Granted projection permission requires a purpose and subject.",
    });
  }

  const source = projection["source"];
  if (!isPlainRecord(source)) {
    issues.push({
      code: "missing_source",
      message: "A source attribution slot is required.",
    });
  } else {
    if (!nonEmptyString(source["id"]) || !nonEmptyString(source["label"])) {
      issues.push({
        code: "missing_source",
        message: "Source attribution requires an id and label.",
      });
    }
    if (!nonEmptyString(source["url"])) {
      issues.push({
        code: "missing_source",
        message: "Source attribution requires a URL.",
      });
    } else {
      try {
        const url = new URL(source["url"]);
        if (
          (url.protocol !== "https:" && url.protocol !== "http:") ||
          url.username ||
          url.password
        ) {
          throw new Error("unsupported protocol");
        }
      } catch {
        issues.push({
          code: "missing_source",
          message: "Source attribution URL must use HTTP or HTTPS.",
        });
      }
    }
  }

  const observation = projection["observation"];
  if (
    !isPlainRecord(observation) ||
    !checkIsoTimestamp(observation["observedAt"], "Observation", [])
  ) {
    issues.push({
      code: "missing_observation",
      message: "A valid source observation timestamp is required.",
    });
  }

  const uncertainty = projection["uncertainty"];
  if (!isPlainRecord(uncertainty) || !nonEmptyString(uncertainty["level"])) {
    issues.push({
      code: "missing_uncertainty",
      message: "An explicit uncertainty slot is required.",
    });
  } else if (
    uncertainty["note"] !== undefined &&
    !isString(uncertainty["note"])
  ) {
    issues.push({
      code: "invalid_projection",
      message: "Uncertainty note must be text when provided.",
    });
  }

  const authority = projection["authority"];
  if (
    !isPlainRecord(authority) ||
    !AUTHORITY_KINDS.has(String(authority["kind"])) ||
    !nonEmptyString(authority["id"]) ||
    !nonEmptyString(authority["label"])
  ) {
    issues.push({
      code: "missing_authority",
      message: "A recognized authority with an id and label is required.",
    });
  }

  const nextAction = projection["nextAction"];
  if (
    !isPlainRecord(nextAction) ||
    !nonEmptyString(nextAction["id"]) ||
    !nonEmptyString(nextAction["label"])
  ) {
    issues.push({
      code: "missing_next_action",
      message: "An explicit next-action slot is required.",
    });
  } else if (!safeHref(nextAction["href"])) {
    issues.push({
      code: "invalid_projection",
      message: "Next-action links must be relative or HTTP(S) URLs.",
    });
  }

  const serializableIssues: string[] = [];
  if (projection["data"] !== undefined) {
    checkSerializable(
      projection["data"],
      "projection.data",
      serializableIssues,
    );
  }
  if (serializableIssues.length > 0) {
    issues.push({
      code: "invalid_projection",
      message: "Projection data must contain only plain serializable values.",
    });
  }

  return issues;
}

function firstProjectionFailure(
  projection: SurfaceProjectionInput,
): SurfaceFailure | null {
  const [first] = validateProjection(projection);
  return first ? { ok: false, ...first } : null;
}

function cloneSlots(projection: SurfaceProjectionInput): RequiredSurfaceSlots {
  const uncertainty: UncertaintySlot = {
    level: projection.uncertainty.level,
  };
  if (projection.uncertainty.note !== undefined) {
    uncertainty.note = projection.uncertainty.note;
  }
  const nextAction: NextActionSlot = {
    id: projection.nextAction.id,
    label: projection.nextAction.label,
  };
  if (projection.nextAction.href !== undefined) {
    nextAction.href = projection.nextAction.href;
  }
  const slots: RequiredSurfaceSlots = {
    source: {
      id: projection.source.id,
      label: projection.source.label,
      url: projection.source.url,
    },
    observation: {
      observedAt: projection.observation.observedAt,
    },
    uncertainty,
    authority: {
      kind: projection.authority.kind,
      id: projection.authority.id,
      label: projection.authority.label,
    },
    nextAction,
  };
  return Object.freeze({
    source: Object.freeze(slots.source),
    observation: Object.freeze(slots.observation),
    uncertainty: Object.freeze(slots.uncertainty),
    authority: Object.freeze(slots.authority),
    nextAction: Object.freeze(slots.nextAction),
  });
}

function cloneProjectionData(
  value: ProjectionData | undefined,
): ProjectionData | undefined {
  if (value === undefined) {
    return undefined;
  }
  return cloneSerializable(value);
}

function projectionForCompile(
  projection: SurfaceProjectionInput,
): CompiledSurface["projection"] {
  const data = cloneProjectionData(projection.data);
  const compiled: CompiledSurface["projection"] = {
    id: projection.id,
    recordType: projection.recordType,
  };
  if (data !== undefined) compiled.data = data;
  return Object.freeze(compiled);
}

function candidateComparator(
  left: { surface: SurfaceFamily; renderer: RendererDefinition },
  right: { surface: SurfaceFamily; renderer: RendererDefinition },
): number {
  return (
    SURFACE_RANK[left.surface] - SURFACE_RANK[right.surface] ||
    left.renderer.records.length - right.renderer.records.length ||
    left.renderer.states.length - right.renderer.states.length ||
    left.renderer.surfaces.length - right.renderer.surfaces.length ||
    left.renderer.id.localeCompare(right.renderer.id) ||
    left.renderer.version.localeCompare(right.renderer.version) ||
    left.renderer.renderer.localeCompare(right.renderer.renderer)
  );
}

function compatibleCandidates(
  projection: SurfaceProjectionInput,
  renderers: readonly RendererDefinition[],
): { surface: SurfaceFamily; renderer: RendererDefinition }[] {
  const allowed = new Set(projection.allowedSurfaces);
  const minimumRank =
    projection.minimumSurface === undefined
      ? 0
      : SURFACE_RANK[projection.minimumSurface];
  const candidates: { surface: SurfaceFamily; renderer: RendererDefinition }[] =
    [];

  for (const renderer of renderers) {
    if (!renderer.records.includes(projection.recordType)) {
      continue;
    }
    if (!renderer.states.includes(projection.state)) {
      continue;
    }
    for (const surface of SURFACE_FAMILIES) {
      if (
        allowed.has(surface) &&
        SURFACE_RANK[surface] >= minimumRank &&
        renderer.surfaces.includes(surface)
      ) {
        candidates.push({ surface, renderer });
      }
    }
  }
  return candidates.sort(candidateComparator);
}

export interface SurfaceRuntime {
  readonly renderers: readonly RendererDefinition[];
  select(projection: SurfaceProjectionInput): SurfaceSelectionResult;
  compile(projection: SurfaceProjectionInput): SurfaceCompilationResult;
}

/**
 * Return a new immutable registry. Registration has no side effects and cannot
 * overwrite an existing descriptor id.
 */
function registerRenderer(
  renderers: readonly RendererDefinition[],
  descriptor: RendererDefinition,
): readonly RendererDefinition[] {
  for (const renderer of renderers) {
    const existingIssues = validateRendererDescriptor(renderer);
    if (existingIssues.length > 0) {
      throw new InvalidRendererDescriptorError(existingIssues);
    }
  }
  const issues = validateRendererDescriptor(descriptor);
  if (issues.length > 0) {
    throw new InvalidRendererDescriptorError(issues);
  }
  if (renderers.some((renderer) => renderer.id === descriptor.id)) {
    throw new InvalidRendererDescriptorError([
      `descriptor.${descriptor.id} is already registered`,
    ]);
  }
  return Object.freeze([
    ...renderers.map(cloneRendererDescriptor),
    cloneRendererDescriptor(descriptor),
  ]);
}

function createRendererRegistry(
  renderers: readonly RendererDefinition[],
): readonly RendererDefinition[] {
  let registered: readonly RendererDefinition[] = Object.freeze([]);
  for (const renderer of renderers) {
    registered = registerRenderer(registered, renderer);
  }
  return registered;
}

/** Build the pure runtime from inert, authored descriptors. */
export function createSurfaceRuntime(
  renderers: readonly RendererDefinition[],
): SurfaceRuntime {
  const registered = createRendererRegistry(renderers);

  const select = (
    projection: SurfaceProjectionInput,
  ): SurfaceSelectionResult => {
    const failure = firstProjectionFailure(projection);
    if (failure) {
      return failure;
    }
    const normalized = projection as SurfaceProjectionInput;
    const candidate = compatibleCandidates(normalized, registered)[0];
    if (!candidate) {
      return {
        ok: false,
        code: "no_compatible_renderer",
        message:
          "No registered renderer satisfies the projection and surface permissions.",
      };
    }
    return {
      ok: true,
      surface: candidate.surface,
      renderer: selectedRenderer(candidate.renderer),
    };
  };

  const compile = (
    projection: SurfaceProjectionInput,
  ): SurfaceCompilationResult => {
    const selection = select(projection);
    if (!selection.ok) {
      return selection;
    }
    const normalized = projection as SurfaceProjectionInput;
    return {
      ok: true,
      value: Object.freeze({
        surface: selection.surface,
        state: normalized.state,
        renderer: selection.renderer,
        projection: projectionForCompile(normalized),
        slots: cloneSlots(normalized),
      }),
    };
  };

  return Object.freeze({
    renderers: registered,
    select,
    compile,
  });
}
