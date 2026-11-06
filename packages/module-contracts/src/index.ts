export const BUFFALO_MODULE_CONTRACT_VERSION = "2.0.0" as const;

export type ContractVersion = `${number}.${number}.${number}`;
export type ContractId = `${string}.${string}`;
export type ContractReference = `${string}#${string}`;

export type StateClass =
  | "public_intelligence"
  | "private_project"
  | "read_projection";

export type AuthorityKind =
  | "person"
  | "organization"
  | "project_owner"
  | "source_owner"
  | "decision_owner"
  | "operator";

export const SURFACE_FAMILY_VALUES = [
  "start",
  "explore",
  "object",
  "work",
] as const;
export type SurfaceFamily = (typeof SURFACE_FAMILY_VALUES)[number];
export const SURFACE_STATE_VALUES = [
  "first_use",
  "return",
  "supervisory",
] as const;
export type SurfaceState = (typeof SURFACE_STATE_VALUES)[number];

interface VersionedDefinition {
  id: ContractId;
  version: ContractVersion;
  description: string;
}

export interface RecordDefinition extends VersionedDefinition {
  stateClass: StateClass;
  canonicalOwner: ContractReference;
  schema: ContractReference;
}

export interface SourceDefinition extends VersionedDefinition {
  authority: "source_owner";
  acquisition: ContractReference;
  supportsRecords: readonly ContractId[];
}

export interface ChangeDefinition extends VersionedDefinition {
  subjectRecords: readonly ContractId[];
  detection: ContractReference;
  materialWhen: string;
}

export interface CapabilityDefinition extends VersionedDefinition {
  records: readonly ContractId[];
  input: ContractReference;
  output: ContractReference;
  implementation: ContractReference;
  requiredPermissions: readonly ContractReference[];
}

export interface RendererDefinition extends VersionedDefinition {
  records: readonly ContractId[];
  surfaces: readonly SurfaceFamily[];
  states: readonly SurfaceState[];
  renderer: ContractReference;
}

export interface PolicyDefinition extends VersionedDefinition {
  appliesTo: readonly ContractId[];
  policy: ContractReference;
}

export interface EvaluationDefinition extends VersionedDefinition {
  targets: readonly ContractId[];
  suite: ContractReference;
}

export interface BuffaloModuleManifest {
  contractVersion: typeof BUFFALO_MODULE_CONTRACT_VERSION;
  id: string;
  version: ContractVersion;
  description: string;
  records: readonly RecordDefinition[];
  sources: readonly SourceDefinition[];
  changes: readonly ChangeDefinition[];
  capabilities: readonly CapabilityDefinition[];
  renderers: readonly RendererDefinition[];
  policies: readonly PolicyDefinition[];
  evaluations: readonly EvaluationDefinition[];
}

export const SEMVER = /^\d+\.\d+\.\d+$/u;
export const CONTRACT_ID = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/u;
const MODULE_ID = /^[a-z][a-z0-9-]*$/u;
export const CONTRACT_REFERENCE =
  /^[a-zA-Z0-9_./-]+#[a-zA-Z_$][a-zA-Z0-9_$]*$/u;
const MANIFEST_KEYS = new Set([
  "contractVersion",
  "id",
  "version",
  "description",
  "records",
  "sources",
  "changes",
  "capabilities",
  "renderers",
  "policies",
  "evaluations",
]);
const COMMON_DEFINITION_KEYS = ["id", "version", "description"] as const;
const DEFINITION_KEYS = {
  records: ["stateClass", "canonicalOwner", "schema"],
  sources: ["authority", "acquisition", "supportsRecords"],
  changes: ["subjectRecords", "detection", "materialWhen"],
  capabilities: [
    "records",
    "input",
    "output",
    "implementation",
    "requiredPermissions",
  ],
  renderers: ["records", "surfaces", "states", "renderer"],
  policies: ["appliesTo", "policy"],
  evaluations: ["targets", "suite"],
} as const;

const ROOT_STRING_FIELDS = [
  "contractVersion",
  "id",
  "version",
  "description",
] as const;
const COLLECTION_NAMES = Object.keys(
  DEFINITION_KEYS,
) as (keyof typeof DEFINITION_KEYS)[];
const STRING_FIELDS_BY_COLLECTION = {
  records: ["stateClass", "canonicalOwner", "schema"],
  sources: ["authority", "acquisition"],
  changes: ["detection", "materialWhen"],
  capabilities: ["input", "output", "implementation"],
  renderers: ["renderer"],
  policies: ["policy"],
  evaluations: ["suite"],
} as const;
const STRING_ARRAY_FIELDS_BY_COLLECTION = {
  records: [],
  sources: ["supportsRecords"],
  changes: ["subjectRecords"],
  capabilities: ["records", "requiredPermissions"],
  renderers: ["records", "surfaces", "states"],
  policies: ["appliesTo"],
  evaluations: ["targets"],
} as const;
const STATE_CLASSES = new Set<StateClass>([
  "public_intelligence",
  "private_project",
  "read_projection",
]);
const SURFACE_FAMILIES = new Set<SurfaceFamily>(SURFACE_FAMILY_VALUES);
const SURFACE_STATES = new Set<SurfaceState>(SURFACE_STATE_VALUES);

export class InvalidModuleManifestError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid Buffalo module manifest:\n- ${issues.join("\n- ")}`);
    this.name = "InvalidModuleManifestError";
    this.issues = issues;
  }
}

function checkVersion(label: string, version: string, issues: string[]): void {
  if (!SEMVER.test(version)) {
    issues.push(`${label} must use a numeric major.minor.patch version`);
  }
}

function checkReferences(
  label: string,
  references: readonly ContractId[],
  known: ReadonlySet<string>,
  issues: string[],
): void {
  for (const reference of references) {
    if (!known.has(reference)) {
      issues.push(`${label} references unknown contract ${reference}`);
    }
  }
}

function checkContractReference(
  label: string,
  reference: string,
  issues: string[],
): void {
  if (!CONTRACT_REFERENCE.test(reference)) {
    issues.push(`${label} must be a module path and named export reference`);
  }
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

export function visitSerializable<T>(
  value: T,
  path: string,
  report: (
    path: string,
    kind: "cycle" | "object" | "value",
    type: string,
  ) => void,
  active: WeakSet<object> = new WeakSet(),
): void {
  if (
    value === null ||
    isString(value) ||
    isBoolean(value) ||
    isFiniteNumber(value)
  )
    return;
  if (!isObject(value)) {
    report(
      path,
      "value",
      Object.prototype.toString.call(value).slice(8, -1).toLowerCase(),
    );
    return;
  }
  if (active.has(value)) {
    report(path, "cycle", "");
    return;
  }
  active.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      visitSerializable(item, `${path}[${index}]`, report, active),
    );
  } else if (
    Object.getPrototypeOf(value) !== Object.prototype &&
    Object.getPrototypeOf(value) !== null
  ) {
    report(path, "object", "");
  } else {
    for (const [key, item] of Object.entries(value))
      visitSerializable(item, `${path}.${key}`, report, active);
  }
  active.delete(value);
}

function checkSerializable<T>(value: T, path: string, issues: string[]): void {
  visitSerializable(value, path, (at, kind, type) => {
    issues.push(
      kind === "cycle"
        ? `${at} must not contain circular references`
        : kind === "object"
          ? `${at} must contain only plain serializable objects`
          : `${at} contains a non-serializable ${type}`,
    );
  });
}

function checkAllowedKeys(
  value: BuffaloModuleManifest | VersionedDefinition,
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!isObject(value) || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function checkManifestFields(
  manifest: unknown,
  issues: string[],
): manifest is BuffaloModuleManifest {
  const startingIssueCount = issues.length;
  if (!isPlainObject(manifest)) {
    issues.push("manifest must be a plain object");
    return false;
  }

  const candidate = manifest;
  for (const field of ROOT_STRING_FIELDS) {
    if (!isString(candidate[field])) {
      issues.push(`manifest.${field} must be a string`);
    }
  }

  for (const collectionName of COLLECTION_NAMES) {
    const collection = candidate[collectionName];
    if (!Array.isArray(collection)) {
      issues.push(`manifest.${collectionName} must be an array`);
      continue;
    }

    collection.forEach((definition, index) => {
      const path = `manifest.${collectionName}[${index}]`;
      if (!isPlainObject(definition)) {
        issues.push(`${path} must be a plain object`);
        return;
      }
      for (const field of COMMON_DEFINITION_KEYS) {
        if (!isString(definition[field])) {
          issues.push(`${path}.${field} must be a string`);
        }
      }
      for (const field of STRING_FIELDS_BY_COLLECTION[collectionName]) {
        if (!isString(definition[field])) {
          issues.push(`${path}.${field} must be a string`);
        }
      }
      for (const field of STRING_ARRAY_FIELDS_BY_COLLECTION[collectionName]) {
        const value = definition[field];
        if (!Array.isArray(value) || value.some((entry) => !isString(entry))) {
          issues.push(`${path}.${field} must be an array of strings`);
        }
      }
    });
  }

  if (issues.length > startingIssueCount) return false;
  return true;
}

export function validateBuffaloModuleManifest<T>(
  manifest: T,
): readonly string[] {
  const issues: string[] = [];
  checkSerializable(manifest, "manifest", issues);
  if (!checkManifestFields(manifest, issues)) {
    return issues;
  }
  for (const record of manifest.records) {
    if (!STATE_CLASSES.has(record.stateClass)) {
      issues.push(`${record.id}.stateClass is not a recognized state class`);
    }
  }
  for (const source of manifest.sources) {
    if (source.authority !== "source_owner") {
      issues.push(`${source.id}.authority must be source_owner`);
    }
  }
  for (const renderer of manifest.renderers) {
    for (const surface of renderer.surfaces) {
      if (!SURFACE_FAMILIES.has(surface)) {
        issues.push(
          `${renderer.id}.surfaces contains unknown value ${surface}`,
        );
      }
    }
    for (const state of renderer.states) {
      if (!SURFACE_STATES.has(state)) {
        issues.push(`${renderer.id}.states contains unknown value ${state}`);
      }
    }
  }
  checkAllowedKeys(manifest, MANIFEST_KEYS, "manifest", issues);
  if (manifest.contractVersion !== BUFFALO_MODULE_CONTRACT_VERSION) {
    issues.push(
      `contractVersion must be ${BUFFALO_MODULE_CONTRACT_VERSION}, received ${manifest.contractVersion}`,
    );
  }
  if (!MODULE_ID.test(manifest.id)) {
    issues.push("module id must be lowercase kebab-case");
  }
  checkVersion("module", manifest.version, issues);

  const collections: readonly (readonly VersionedDefinition[])[] = [
    manifest.records,
    manifest.sources,
    manifest.changes,
    manifest.capabilities,
    manifest.renderers,
    manifest.policies,
    manifest.evaluations,
  ];
  const definitions = collections.flat();
  const known = new Set<string>();

  for (const definition of definitions) {
    if (!CONTRACT_ID.test(definition.id)) {
      issues.push(
        `${definition.id} must be a lowercase namespaced contract id`,
      );
    }
    if (!definition.id.startsWith(`${manifest.id}.`)) {
      issues.push(`${definition.id} must use the ${manifest.id}. namespace`);
    }
    if (known.has(definition.id)) {
      issues.push(`${definition.id} is declared more than once`);
    }
    known.add(definition.id);
    checkVersion(definition.id, definition.version, issues);
    if (!definition.description.trim()) {
      issues.push(`${definition.id} requires a description`);
    }
  }

  for (const [collectionName, extraKeys] of Object.entries(DEFINITION_KEYS)) {
    const allowed = new Set<string>([...COMMON_DEFINITION_KEYS, ...extraKeys]);
    for (const definition of manifest[
      collectionName as keyof typeof DEFINITION_KEYS
    ]) {
      checkAllowedKeys(
        definition,
        allowed,
        `manifest.${collectionName}.${definition.id}`,
        issues,
      );
    }
  }

  const records = new Set(manifest.records.map(({ id }) => id));

  for (const source of manifest.sources) {
    checkContractReference(
      `${source.id}.acquisition`,
      source.acquisition,
      issues,
    );
    checkReferences(source.id, source.supportsRecords, records, issues);
  }
  for (const change of manifest.changes) {
    checkContractReference(`${change.id}.detection`, change.detection, issues);
    checkReferences(change.id, change.subjectRecords, records, issues);
  }
  for (const record of manifest.records) {
    checkContractReference(
      `${record.id}.canonicalOwner`,
      record.canonicalOwner,
      issues,
    );
    checkContractReference(`${record.id}.schema`, record.schema, issues);
  }
  for (const capability of manifest.capabilities) {
    checkReferences(capability.id, capability.records, records, issues);
    checkContractReference(`${capability.id}.input`, capability.input, issues);
    checkContractReference(
      `${capability.id}.output`,
      capability.output,
      issues,
    );
    checkContractReference(
      `${capability.id}.implementation`,
      capability.implementation,
      issues,
    );
    for (const permission of capability.requiredPermissions) {
      checkContractReference(
        `${capability.id}.requiredPermissions`,
        permission,
        issues,
      );
    }
  }
  for (const renderer of manifest.renderers) {
    checkReferences(renderer.id, renderer.records, records, issues);
    checkContractReference(
      `${renderer.id}.renderer`,
      renderer.renderer,
      issues,
    );
    if (renderer.surfaces.length === 0) {
      issues.push(`${renderer.id} must name at least one surface family`);
    }
  }
  for (const definition of [...manifest.policies, ...manifest.evaluations]) {
    const references =
      "appliesTo" in definition ? definition.appliesTo : definition.targets;
    checkReferences(definition.id, references, known, issues);
    const reference =
      "policy" in definition ? definition.policy : definition.suite;
    checkContractReference(definition.id, reference, issues);
  }

  return issues;
}

export function defineBuffaloModule<const T extends BuffaloModuleManifest>(
  manifest: T,
): Readonly<T> {
  const issues = validateBuffaloModuleManifest(manifest);
  if (issues.length > 0) {
    throw new InvalidModuleManifestError(issues);
  }
  return deepFreeze(manifest);
}

function deepFreeze<T>(value: T, seen: WeakSet<object> = new WeakSet()): T {
  if (!isObject(value) || seen.has(value)) {
    return value;
  }
  seen.add(value);
  for (const nested of Object.values(value)) {
    deepFreeze(nested, seen);
  }
  return Object.freeze(value);
}
