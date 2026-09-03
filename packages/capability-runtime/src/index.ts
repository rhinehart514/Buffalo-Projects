import {
  defineBuffaloModule,
  type BuffaloModuleManifest,
  type CapabilityDefinition,
  type ContractId,
  type ContractReference,
  type ContractVersion,
} from "@buffalo/module-contracts";

/**
 * The context available while a surface progressively discovers capability.
 * Omitted fields do not constrain discovery. A supplied permission collection
 * means that only capabilities whose required permissions are all present may
 * be returned.
 */
export interface CapabilityContext {
  readonly moduleIds?: readonly string[];
  readonly recordIds?: readonly ContractId[];
  readonly grantedPermissions?: readonly ContractReference[];
}

interface MutableCapabilityContext {
  moduleIds?: readonly string[];
  recordIds?: readonly ContractId[];
  grantedPermissions?: readonly ContractReference[];
}

export interface CapabilitySelectionOptions {
  readonly limit?: number;
}

/**
 * A descriptor is the only thing this package returns for a capability. The
 * implementation field is an inspectable reference; it is never imported or
 * invoked by this package.
 */
export interface CapabilityDescriptor {
  readonly moduleId: string;
  readonly moduleVersion: ContractVersion;
  readonly id: ContractId;
  readonly version: ContractVersion;
  readonly description: string;
  readonly input: ContractReference;
  readonly output: ContractReference;
  readonly implementation: ContractReference;
  readonly requiredPermissions: readonly ContractReference[];
  /** Records this capability can interpret or operate. */
  readonly recordIds: readonly ContractId[];
}

export interface ModuleDescriptor {
  readonly id: string;
  readonly version: ContractVersion;
  readonly description: string;
  readonly recordIds: readonly ContractId[];
  readonly capabilityIds: readonly ContractId[];
}

export interface ProgressiveCapabilitySelection {
  readonly context: Readonly<CapabilityContext>;
  readonly capabilities: readonly CapabilityDescriptor[];
}

export type CapabilityRegistryErrorCode =
  | "invalid_manifest"
  | "duplicate_module";

export class CapabilityRegistryError extends Error {
  readonly code: CapabilityRegistryErrorCode;

  constructor(code: CapabilityRegistryErrorCode, message: string) {
    super(message);
    this.name = "CapabilityRegistryError";
    this.code = code;
  }
}

export class DuplicateModuleIdError extends CapabilityRegistryError {
  readonly moduleId: string;

  constructor(moduleId: string) {
    super(
      "duplicate_module",
      `Cannot register Buffalo module "${moduleId}": the module id is already registered.`,
    );
    this.name = "DuplicateModuleIdError";
    this.moduleId = moduleId;
  }
}

function unique<T>(values: readonly T[]): readonly T[] {
  return [...new Set(values)];
}

function descriptorForCapability(
  manifest: BuffaloModuleManifest,
  capability: CapabilityDefinition,
): CapabilityDescriptor {
  return Object.freeze({
    moduleId: manifest.id,
    moduleVersion: manifest.version,
    id: capability.id,
    version: capability.version,
    description: capability.description,
    input: capability.input,
    output: capability.output,
    implementation: capability.implementation,
    requiredPermissions: Object.freeze([...capability.requiredPermissions]),
    recordIds: Object.freeze(unique(capability.records)),
  });
}

function moduleDescriptorForManifest(
  manifest: BuffaloModuleManifest,
): ModuleDescriptor {
  return Object.freeze({
    id: manifest.id,
    version: manifest.version,
    description: manifest.description,
    recordIds: Object.freeze(unique(manifest.records.map(({ id }) => id))),
    capabilityIds: Object.freeze(
      unique(manifest.capabilities.map(({ id }) => id)),
    ),
  });
}

function matchesContext(
  descriptor: CapabilityDescriptor,
  context: CapabilityContext,
): boolean {
  const moduleIds = context.moduleIds ?? [];
  if (moduleIds.length > 0 && !moduleIds.includes(descriptor.moduleId)) {
    return false;
  }

  const recordIds = context.recordIds ?? [];
  if (
    recordIds.length > 0 &&
    !recordIds.every((recordId) => descriptor.recordIds.includes(recordId))
  ) {
    return false;
  }

  const permissionContextSupplied = context.grantedPermissions !== undefined;
  if (permissionContextSupplied) {
    const permissions = new Set(context.grantedPermissions);
    if (
      !descriptor.requiredPermissions.every((permission) =>
        permissions.has(permission),
      )
    ) {
      return false;
    }
  }

  return true;
}

function applyLimit(
  descriptors: readonly CapabilityDescriptor[],
  options: CapabilitySelectionOptions | undefined,
): readonly CapabilityDescriptor[] {
  const limit = options?.limit;
  if (limit === undefined) {
    return descriptors;
  }
  if (!Number.isInteger(limit) || limit < 0) {
    throw new RangeError(
      "Capability selection limit must be a non-negative integer",
    );
  }
  return Object.freeze([...descriptors].slice(0, limit));
}

function snapshotContext(
  context: CapabilityContext,
): Readonly<CapabilityContext> {
  const snapshot: MutableCapabilityContext = {};
  if (context.moduleIds !== undefined) {
    snapshot.moduleIds = Object.freeze([...context.moduleIds]);
  }
  if (context.recordIds !== undefined) {
    snapshot.recordIds = Object.freeze([...context.recordIds]);
  }
  if (context.grantedPermissions !== undefined) {
    snapshot.grantedPermissions = Object.freeze([...context.grantedPermissions]);
  }
  return Object.freeze(snapshot);
}

/**
 * Pure registry of validated module descriptors. It deliberately has no
 * resolver or executor: composition roots outside this package may map a
 * returned implementation reference to a statically controlled implementation.
 */
export class CapabilityRegistry {
  private readonly modules = new Map<string, ModuleDescriptor>();
  private readonly capabilities = new Map<string, CapabilityDescriptor>();

  constructor(manifests: readonly BuffaloModuleManifest[] = []) {
    for (const manifest of manifests) {
      this.register(manifest);
    }
  }

  get moduleCount(): number {
    return this.modules.size;
  }

  get capabilityCount(): number {
    return this.capabilities.size;
  }

  /**
   * Validate and register one manifest. Validation and duplicate checks happen
   * before any registry map is mutated, so a failed registration is atomic.
   */
  register(manifest: BuffaloModuleManifest): this {
    const trusted = defineBuffaloModule(manifest);

    if (this.modules.has(trusted.id)) {
      throw new DuplicateModuleIdError(trusted.id);
    }

    const moduleDescriptor = moduleDescriptorForManifest(trusted);
    const capabilityDescriptors = trusted.capabilities.map((capability) =>
      descriptorForCapability(trusted, capability),
    );

    this.modules.set(trusted.id, moduleDescriptor);
    for (const descriptor of capabilityDescriptors) {
      this.capabilities.set(descriptor.id, descriptor);
    }
    return this;
  }

  listModules(): readonly ModuleDescriptor[] {
    return Object.freeze([...this.modules.values()]);
  }

  /**
   * Return descriptors matching the supplied context. The result contains no
   * executable values; implementation references remain strings.
   */
  discover(context: CapabilityContext = {}): readonly CapabilityDescriptor[] {
    return Object.freeze(
      [...this.capabilities.values()].filter((descriptor) =>
        matchesContext(descriptor, context),
      ),
    );
  }

  /**
   * Select a bounded descriptor set. Calling this again with a more specific
   * context is the progressive path: module, record, and permission context
   * can be added without loading an implementation.
   */
  select(
    context: CapabilityContext = {},
    options?: CapabilitySelectionOptions,
  ): readonly CapabilityDescriptor[] {
    return applyLimit(this.discover(context), options);
  }

  /**
   * Apply a sequence of increasingly specific contexts and retain each
   * intermediate descriptor set. Each stage only narrows its predecessor.
   */
  selectProgression(
    contexts: readonly CapabilityContext[],
  ): readonly ProgressiveCapabilitySelection[] {
    let candidates = [...this.capabilities.values()];
    const selections = contexts.map((context) => {
      candidates = candidates.filter((descriptor) =>
        matchesContext(descriptor, context),
      );
      return Object.freeze({
        context: snapshotContext(context),
        capabilities: Object.freeze([...candidates]),
      });
    });
    return Object.freeze(selections);
  }
}

export function createCapabilityRegistry(
  manifests: readonly BuffaloModuleManifest[] = [],
): CapabilityRegistry {
  return new CapabilityRegistry(manifests);
}
