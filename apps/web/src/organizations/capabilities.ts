import "server-only";

import {
  parseOrganizationAuthoredFields,
  parseOrganizationGrant,
  parseOrganizationIdentityResolution,
  parseOrganizationSourceConnection,
  type OrganizationGrantV1,
  type OrganizationIdentityResolutionV1,
  type OrganizationPublicProjectionV1,
  type OrganizationRecordV1,
  type OrganizationSourceConnectionV1,
} from "./contracts";
import { organizationById, resolveOrganizationIdentifier } from "./identity";
import {
  authorizeOrganizationOperation,
  canPublishOrganization,
  type OrganizationActor,
  type OrganizationOperation,
} from "./policy";
import {
  buildOrganizationPublicProjection,
  pinProjectionReaders,
  projectPublicOrganization,
  resolveOrganizationIdentityId,
  type OrganizationProjectionResult,
  type OrganizationProjectionOptions,
} from "./projections";
import {
  derivePublicOrganizations,
  findDerivedPublicOrganization,
} from "./publicIndex";
import { createPublicOrganizationRepository } from "./publicSnapshot";
import {
  createOrganizationRepository,
  OrganizationRepositoryError,
  type OrganizationCreateOptions,
  type OrganizationGrantMutationOptions,
  type OrganizationRepository,
  type OrganizationRepositoryMutationOptions,
} from "./repository";

import { boundedRead } from "@/lib/boundedRead";

export interface FindOrganizationInput {
  readonly idOrSlug: string;
}

// Long enough for a fresh instance to open Firestore and list every
// Organization. At 1.5s, cold renders of /organizations timed out and, since a
// failed read fails closed, crawlers got a 500 instead of the page. A cached
// page never waits on this; only a render does.
const DEFAULT_PUBLIC_ORGANIZATION_READ_DEADLINE_MS = 5_000;

export type FindOrganizationResult =
  | {
      readonly found: true;
      readonly projection: ReturnType<typeof buildOrganizationPublicProjection>;
    }
  | { readonly found: false; readonly projection: null };

export interface ManagedOrganizationRead {
  readonly organization: OrganizationRecordV1;
  readonly grants: readonly OrganizationGrantV1[];
}

export interface OrganizationCapabilityErrorDetails {
  readonly operation?: OrganizationOperation;
  readonly organizationId?: string;
  readonly cause?: string;
}

export class OrganizationCapabilityError extends Error {
  constructor(
    readonly code:
      | "invalid_input"
      | "not_found"
      | "unauthorized"
      | "not_public"
      | "revision_conflict"
      | "repository_error",
    message: string,
    readonly details?: OrganizationCapabilityErrorDetails,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "OrganizationCapabilityError";
  }
}

/**
 * Carry a failed read's own error as the `cause`, so the server log names the
 * Firestore failure instead of only "failed".
 */
function readFailureOptions(read: {
  readonly status: "failed" | "timed-out";
  readonly error?: unknown;
}): ErrorOptions | undefined {
  return read.status === "failed" ? { cause: read.error } : undefined;
}

export interface OrganizationMutationResult {
  readonly organization: OrganizationRecordV1;
  readonly changedFields: readonly string[];
  readonly publicImpact: "unchanged" | "changed" | "withdrawn";
}

export interface OrganizationExportV1 {
  readonly schemaVersion: 1;
  readonly exportedAt: string;
  readonly organization: OrganizationRecordV1;
  readonly grants: readonly OrganizationGrantV1[];
  readonly sources: readonly OrganizationSourceConnectionV1[];
}

function mapRepositoryError(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- Repository failures cross an external error boundary and are normalized here.
  error: unknown,
  operation?: OrganizationOperation,
  organizationId?: string,
): OrganizationCapabilityError {
  if (error instanceof OrganizationCapabilityError) {
    return error;
  }
  if (error instanceof OrganizationRepositoryError) {
    const code =
      error.code === "not_found"
        ? "not_found"
        : error.code === "revision_conflict"
          ? "revision_conflict"
          : "repository_error";
    return new OrganizationCapabilityError(code, error.message, {
      operation,
      organizationId,
      cause: error.code,
    });
  }
  return new OrganizationCapabilityError(
    "repository_error",
    "Organization operation failed",
    {
      operation,
      organizationId,
      cause: error instanceof Error ? error.message : String(error),
    },
  );
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This adapter validates the identifier before repository access.
function requiredIdentifier(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new OrganizationCapabilityError(
      "invalid_input",
      "Organization id or slug is required",
    );
  }
  return value.trim();
}

function isLikelySlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(value);
}

function operationError(
  operation: OrganizationOperation,
  organizationId: string,
): OrganizationCapabilityError {
  return new OrganizationCapabilityError(
    "unauthorized",
    "The subject does not have authority for this Organization operation",
    { operation, organizationId },
  );
}

function publicImpact(
  previous: OrganizationRecordV1,
  next: OrganizationRecordV1,
): OrganizationMutationResult["publicImpact"] {
  if (previous.lifecycle === "active" && next.lifecycle !== "active") {
    return "withdrawn";
  }
  const publicFields = [
    "displayName",
    "aliases",
    "canonicalWebsite",
    "authoredDescription",
    "authoredLinks",
    "lifecycle",
    "identityState",
    "stewardship",
  ] as const;
  return publicFields.some(
    (field) => JSON.stringify(previous[field]) !== JSON.stringify(next[field]),
  )
    ? "changed"
    : "unchanged";
}

type OrganizationAuthoredMutationCommand = Omit<
  OrganizationRepositoryMutationOptions,
  "actorId" | "changedFields"
> & { readonly changedFields?: readonly string[] };

function mutationOptions(
  actor: OrganizationActor,
  command: OrganizationAuthoredMutationCommand,
  changedFields: readonly string[],
): OrganizationRepositoryMutationOptions {
  return {
    ...command,
    actorId: actor.subjectId,
    changedFields,
  };
}

type OrganizationGrantCommand = Omit<
  OrganizationGrantMutationOptions,
  "actorId"
>;

function grantMutationOptions(
  actor: OrganizationActor,
  command: OrganizationGrantCommand,
  changedFields: readonly string[],
): OrganizationGrantMutationOptions {
  return {
    ...command,
    actorId: actor.subjectId,
    changedFields,
  };
}

export interface OrganizationCapabilities {
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability validates adapter input before resolving an Organization.
  findOrganization(input: unknown): Promise<FindOrganizationResult>;
  readManagedOrganization(
    organizationId: string,
    actor: OrganizationActor,
  ): Promise<ManagedOrganizationRead>;
  updateAuthoredFields(
    organizationId: string,
    actor: OrganizationActor,
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability parses authored fields at its module boundary.
    fields: unknown,
    command: Omit<
      OrganizationRepositoryMutationOptions,
      "actorId" | "changedFields"
    > & {
      readonly changedFields?: readonly string[];
    },
  ): Promise<OrganizationMutationResult>;
  connectSource(
    organizationId: string,
    actor: OrganizationActor,
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability parses source data at its module boundary.
    source: unknown,
    command: Omit<OrganizationGrantMutationOptions, "actorId">,
  ): Promise<
    OrganizationMutationResult & {
      readonly source: OrganizationSourceConnectionV1;
    }
  >;
  publishOrganization(
    organizationId: string,
    actor: OrganizationActor,
    options?: OrganizationProjectionOptions,
  ): Promise<ReturnType<typeof buildOrganizationPublicProjection>>;
  manageGrant(
    organizationId: string,
    actor: OrganizationActor,
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability parses grant data at its module boundary.
    grant: unknown,
    command: Omit<OrganizationGrantMutationOptions, "actorId">,
  ): Promise<
    OrganizationMutationResult & { readonly grant: OrganizationGrantV1 }
  >;
  revokeGrant(
    organizationId: string,
    grantId: string,
    actor: OrganizationActor,
    command: Omit<OrganizationGrantMutationOptions, "actorId">,
  ): Promise<
    OrganizationMutationResult & { readonly grant: OrganizationGrantV1 }
  >;
  exportOrganization(
    organizationId: string,
    actor: OrganizationActor,
  ): Promise<OrganizationExportV1>;
  saveIdentityResolution(
    actor: OrganizationActor,
    // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability parses identity-resolution data at its module boundary.
    resolution: unknown,
    administrativeReason: string,
  ): Promise<OrganizationIdentityResolutionV1>;
  createOrganization(
    actor: OrganizationActor,
    record: OrganizationRecordV1,
    options?: Omit<OrganizationCreateOptions, "actorId">,
  ): Promise<OrganizationRecordV1>;
  withdrawOrganization(
    organizationId: string,
    actor: OrganizationActor,
    command: Omit<
      OrganizationRepositoryMutationOptions,
      "actorId" | "changedFields"
    >,
  ): Promise<OrganizationMutationResult>;
}

export type OrganizationPublicRepository = Pick<
  OrganizationRepository,
  "get" | "getBySlug"
> &
  Partial<
    Pick<
      OrganizationRepository,
      | "list"
      | "listSourceConnections"
      | "listAllSourceConnections"
      | "listIdentityResolutions"
    >
  >;

function optionalOrganizationList<T>(
  read: (() => Promise<readonly T[]>) | undefined,
): Promise<readonly T[]> {
  if (!read) {
    return Promise.resolve([]);
  }
  return Promise.resolve().then(read);
}

async function hydratedProjectionOptions(
  repository: OrganizationPublicRepository,
  organizationId: string,
  defaults: OrganizationProjectionOptions,
): Promise<OrganizationProjectionOptions> {
  const [resolutions, connectedSources] = await Promise.all([
    optionalOrganizationList(
      defaults.resolutions
        ? undefined
        : () => repository.listIdentityResolutions?.() ?? Promise.resolve([]),
    ),
    defaults.connectedSources
      ? Promise.resolve(defaults.connectedSources)
      : optionalOrganizationList(
          () =>
            repository.listSourceConnections?.(organizationId) ??
            Promise.resolve([]),
        ),
  ]);

  const options: OrganizationProjectionOptions = {
    ...defaults,
    resolutions: defaults.resolutions ?? resolutions,
    connectedSources: defaults.connectedSources ?? connectedSources,
  };
  return options;
}

async function projectPersistedOrganization(
  organization: OrganizationRecordV1,
  repository: OrganizationPublicRepository,
  defaults: OrganizationProjectionOptions,
): Promise<OrganizationProjectionResult> {
  return projectPublicOrganization(
    organization,
    await hydratedProjectionOptions(repository, organization.id, defaults),
  );
}

async function readPersistedOrganization(
  identifier: string,
  repository: OrganizationPublicRepository,
): Promise<OrganizationRecordV1 | null> {
  // Canonical IDs such as requested-{hash} can also match the slug syntax.
  // Keep slug precedence, then try the ID before treating the canonical store as a miss.
  return isLikelySlug(identifier)
    ? resolveOrganizationIdentifier(repository, identifier, "slug")
    : organizationById(repository, identifier);
}

function derivedOrganizationProjections(
  options: OrganizationProjectionOptions,
): readonly OrganizationPublicProjectionV1[] {
  return derivePublicOrganizations({ readers: options.readers }).flatMap(
    (organization) => {
      const result = projectPublicOrganization(organization, options);
      return result.ok ? [result.value] : [];
    },
  );
}

async function boundedPersistedOrganizationProjection(
  organization: OrganizationRecordV1,
  repository: OrganizationPublicRepository,
  options: OrganizationProjectionOptions,
  readDeadlineMs: number,
): Promise<OrganizationProjectionResult> {
  const projected = await boundedRead(
    projectPersistedOrganization(organization, repository, options),
    readDeadlineMs,
  );
  if (projected.status !== "resolved") {
    throw new OrganizationCapabilityError(
      "repository_error",
      "Organization public projection could not be read",
      {
        organizationId: organization.id,
        cause: projected.status,
      },
      readFailureOptions(projected),
    );
  }
  return projected.value;
}

/**
 * List public Organization projections from the canonical store and the
 * source-derived migration bridge. The bridge is used after a successful
 * canonical miss; a failed canonical read is surfaced so it cannot bypass a
 * withdrawal that the store has not been able to confirm.
 */
export async function listPublicOrganizationProjections(
  repository: OrganizationPublicRepository = createPublicOrganizationRepository(),
  requestedOptions: OrganizationProjectionOptions = {},
  readDeadlineMs = DEFAULT_PUBLIC_ORGANIZATION_READ_DEADLINE_MS,
): Promise<readonly OrganizationPublicProjectionV1[]> {
  // Every Organization below reads the same published jobs and events.
  const options = pinProjectionReaders(requestedOptions);
  if (!repository.list) {
    return derivedOrganizationProjections(options);
  }

  const listOrganizations = () =>
    repository.list?.() ?? Promise.resolve<readonly OrganizationRecordV1[]>([]);
  // The three reads are independent and a bounded read never rejects, so they
  // run at once and their failures are still reported in the order below.
  // The third is one collection-group read that replaces a per-Organization
  // source read when the repository supports it. Organizations whose sources
  // are malformed keep the per-Organization read so the failure surfaces
  // exactly as before.
  const [recordsRead, resolutionsRead, sourceIndex] = await Promise.all([
    boundedRead(
      Promise.resolve().then(() => listOrganizations()),
      readDeadlineMs,
    ),
    boundedRead(
      options.resolutions
        ? Promise.resolve(options.resolutions)
        : optionalOrganizationList(
            () => repository.listIdentityResolutions?.() ?? Promise.resolve([]),
          ),
      readDeadlineMs,
    ),
    !options.connectedSources && repository.listAllSourceConnections
      ? boundedRead(
          Promise.resolve().then(
            () =>
              repository.listAllSourceConnections?.() ?? Promise.resolve(null),
          ),
          readDeadlineMs,
        )
      : null,
  ]);
  if (recordsRead.status !== "resolved") {
    throw new OrganizationCapabilityError(
      "repository_error",
      "Public Organizations could not be read",
      { cause: recordsRead.status },
      readFailureOptions(recordsRead),
    );
  }

  const records = recordsRead.value;
  if (resolutionsRead.status !== "resolved") {
    throw new OrganizationCapabilityError(
      "repository_error",
      "Organization identity resolutions could not be read",
      { cause: resolutionsRead.status },
      readFailureOptions(resolutionsRead),
    );
  }
  const resolutions = resolutionsRead.value;
  const canonicalIds = new Set<string>();
  const canonicalSlugs = new Set<string>();
  for (const record of records) {
    canonicalSlugs.add(record.slug);
    try {
      canonicalIds.add(resolveOrganizationIdentityId(record.id, resolutions));
    } catch {
      canonicalIds.add(record.id);
    }
  }

  const indexedSources =
    sourceIndex?.status === "resolved" ? sourceIndex.value : null;
  const malformedSources = new Set(
    indexedSources?.malformedOrganizationIds ?? [],
  );

  const canonicalProjections = await Promise.all(
    records.map((record) =>
      boundedPersistedOrganizationProjection(
        record,
        repository,
        indexedSources && !malformedSources.has(record.id)
          ? {
              ...options,
              resolutions,
              connectedSources: indexedSources.sources[record.id] ?? [],
            }
          : { ...options, resolutions },
        readDeadlineMs,
      ),
    ),
  );
  const projections: OrganizationPublicProjectionV1[] = canonicalProjections
    .filter(
      (
        result,
      ): result is {
        readonly ok: true;
        readonly value: OrganizationPublicProjectionV1;
      } => result.ok,
    )
    .map((result) => result.value);

  const derived = derivePublicOrganizations({ readers: options.readers });
  for (const record of derived) {
    let canonicalId = record.id;
    try {
      canonicalId = resolveOrganizationIdentityId(record.id, resolutions);
    } catch {
      // An invalid resolution cannot merge a source record into another
      // Organization. The source-derived identity remains independently read.
    }
    if (canonicalIds.has(canonicalId) || canonicalSlugs.has(record.slug)) {
      continue;
    }
    const result = projectPublicOrganization(record, {
      ...options,
      resolutions,
    });
    if (result.ok) {
      projections.push(result.value);
    }
  }

  return projections.sort((left, right) =>
    left.organization.displayName.localeCompare(right.organization.displayName),
  );
}

export async function findOrganization(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability validates adapter input before resolving an Organization.
  input: unknown,
  repository: OrganizationPublicRepository,
  defaultProjectionOptions: OrganizationProjectionOptions = {},
): Promise<FindOrganizationResult> {
  try {
    const candidate =
      typeof input === "object" && input !== null
        ? (input as Record<string, unknown>)["idOrSlug"]
        : input;
    const identifier = requiredIdentifier(candidate);
    const organization = await readPersistedOrganization(
      identifier,
      repository,
    );
    const publicOrganization =
      organization ??
      findDerivedPublicOrganization(identifier, {
        readers: defaultProjectionOptions.readers,
      });
    if (!publicOrganization) {
      return { found: false, projection: null };
    }
    const result = organization
      ? await projectPersistedOrganization(
          organization,
          repository,
          defaultProjectionOptions,
        )
      : projectPublicOrganization(publicOrganization, defaultProjectionOptions);
    if (!result.ok) {
      return { found: false, projection: null };
    }
    return { found: true, projection: result.value };
  } catch (error) {
    throw mapRepositoryError(error);
  }
}

/**
 * Build Organization capabilities around an injected repository. The
 * repository is intentionally supplied at the composition root so every
 * protected call can re-resolve grants and revisions on the server.
 */
export function createOrganizationCapabilities(
  repository: OrganizationRepository = createOrganizationRepository(),
  defaultProjectionOptions: OrganizationProjectionOptions = {},
): OrganizationCapabilities {
  async function getOrganization(id: string): Promise<OrganizationRecordV1> {
    const organization = await repository.get(id);
    if (!organization) {
      throw new OrganizationCapabilityError(
        "not_found",
        "Organization was not found",
        { organizationId: id },
      );
    }
    return organization;
  }

  async function authorize(
    organizationId: string,
    actor: OrganizationActor,
    operation: OrganizationOperation,
    administrativeReason?: string,
  ): Promise<{
    readonly organization: OrganizationRecordV1;
    readonly grants: readonly OrganizationGrantV1[];
  }> {
    const organization = await getOrganization(organizationId);
    const grants = await repository.listGrants(organization.id);
    const decision = authorizeOrganizationOperation({
      actor,
      organizationId: organization.id,
      grants,
      operation,
      administrativeReason,
    });
    if (!decision.allowed) {
      throw operationError(operation, organization.id);
    }
    return { organization, grants };
  }

  return {
    findOrganization: (input) =>
      findOrganization(input, repository, defaultProjectionOptions),

    async readManagedOrganization(
      organizationId: string,
      actor: OrganizationActor,
    ): Promise<ManagedOrganizationRead> {
      try {
        return await authorize(organizationId, actor, "read");
      } catch (error) {
        throw mapRepositoryError(error, "read", organizationId);
      }
    },

    async updateAuthoredFields(
      organizationId: string,
      actor: OrganizationActor,
      // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability parses authored fields at its module boundary.
      fields: unknown,
      command,
    ): Promise<OrganizationMutationResult> {
      try {
        const parsedFields = parseOrganizationAuthoredFields(fields);
        const { organization } = await authorize(
          organizationId,
          actor,
          "edit-authored-fields",
        );
        const changedFields = Object.keys(parsedFields).sort();
        const next = await repository.updateAuthoredFields(
          organization.id,
          parsedFields,
          mutationOptions(actor, command, changedFields),
        );
        return {
          organization: next,
          changedFields,
          publicImpact: publicImpact(organization, next),
        };
      } catch (error) {
        throw mapRepositoryError(error, "edit-authored-fields", organizationId);
      }
    },

    async connectSource(
      organizationId: string,
      actor: OrganizationActor,
      // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability parses source data at its module boundary.
      source: unknown,
      command,
    ) {
      try {
        const parsedSource = parseOrganizationSourceConnection(source);
        const { organization } = await authorize(
          organizationId,
          actor,
          "connect-source",
        );
        if (parsedSource.organizationId !== organization.id) {
          throw new OrganizationCapabilityError(
            "invalid_input",
            "Source connection belongs to a different Organization",
            { organizationId: organization.id },
          );
        }
        const result = await repository.saveSourceConnection(
          parsedSource,
          grantMutationOptions(actor, command, ["sources"]),
        );
        return {
          organization: result.organization,
          source: result.connection,
          changedFields: ["sources"],
          publicImpact: publicImpact(organization, result.organization),
        };
      } catch (error) {
        throw mapRepositoryError(error, "connect-source", organizationId);
      }
    },

    async publishOrganization(
      organizationId: string,
      actor: OrganizationActor,
      options = {},
    ) {
      try {
        const { organization, grants } = await authorize(
          organizationId,
          actor,
          "publish",
        );
        if (!canPublishOrganization(actor, organization, grants)) {
          throw operationError("publish", organization.id);
        }
        const [connections, resolutions] = await Promise.all([
          repository.listSourceConnections(organization.id),
          repository.listIdentityResolutions(),
        ]);
        return buildOrganizationPublicProjection(organization, {
          ...defaultProjectionOptions,
          ...options,
          connectedSources: connections,
          resolutions,
        });
      } catch (error) {
        throw mapRepositoryError(error, "publish", organizationId);
      }
    },

    async manageGrant(
      organizationId: string,
      actor: OrganizationActor,
      // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability parses grant data at its module boundary.
      grant: unknown,
      command,
    ) {
      try {
        const parsedGrant = parseOrganizationGrant(grant);
        const { organization } = await authorize(
          organizationId,
          actor,
          "manage-grants",
        );
        if (parsedGrant.organizationId !== organization.id) {
          throw new OrganizationCapabilityError(
            "invalid_input",
            "Grant belongs to a different Organization",
            { organizationId: organization.id },
          );
        }
        const result = await repository.upsertGrant(
          parsedGrant,
          grantMutationOptions(actor, command, ["grants"]),
        );
        return {
          organization: result.organization,
          grant: result.grant,
          changedFields: ["grants"],
          publicImpact: publicImpact(organization, result.organization),
        };
      } catch (error) {
        throw mapRepositoryError(error, "manage-grants", organizationId);
      }
    },

    async revokeGrant(
      organizationId: string,
      grantId: string,
      actor: OrganizationActor,
      command,
    ) {
      try {
        const { organization } = await authorize(
          organizationId,
          actor,
          "manage-grants",
        );
        const result = await repository.revokeGrant(
          organization.id,
          requiredIdentifier(grantId),
          grantMutationOptions(actor, command, ["grants"]),
        );
        return {
          organization: result.organization,
          grant: result.grant,
          changedFields: ["grants"],
          publicImpact: publicImpact(organization, result.organization),
        };
      } catch (error) {
        throw mapRepositoryError(error, "manage-grants", organizationId);
      }
    },

    async exportOrganization(
      organizationId: string,
      actor: OrganizationActor,
    ): Promise<OrganizationExportV1> {
      try {
        const { organization, grants } = await authorize(
          organizationId,
          actor,
          "export",
        );
        const sources = await repository.listSourceConnections(organization.id);
        return {
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          organization,
          grants: actor.kind === "person" ? grants : [],
          sources,
        };
      } catch (error) {
        throw mapRepositoryError(error, "export", organizationId);
      }
    },

    async saveIdentityResolution(
      actor: OrganizationActor,
      // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The capability parses identity-resolution data at its module boundary.
      resolution: unknown,
      administrativeReason: string,
    ): Promise<OrganizationIdentityResolutionV1> {
      try {
        const parsed = parseOrganizationIdentityResolution(resolution);
        const decision = authorizeOrganizationOperation({
          actor,
          organizationId: parsed.organizationId,
          grants: [],
          operation: "resolve-identity",
          administrativeReason,
        });
        if (!decision.allowed) {
          throw operationError("resolve-identity", parsed.organizationId);
        }
        return await repository.saveIdentityResolution(parsed);
      } catch (error) {
        throw mapRepositoryError(error, "resolve-identity");
      }
    },

    async createOrganization(
      actor: OrganizationActor,
      record: OrganizationRecordV1,
      options = {},
    ): Promise<OrganizationRecordV1> {
      try {
        if (!actor.globalAdmin || !options.reason?.trim()) {
          throw new OrganizationCapabilityError(
            "unauthorized",
            "Only a global administrator with a creation reason can create an Organization",
          );
        }
        return await repository.create(record, {
          ...options,
          actorId: actor.subjectId,
        });
      } catch (error) {
        throw mapRepositoryError(error);
      }
    },

    async withdrawOrganization(
      organizationId: string,
      actor: OrganizationActor,
      command,
    ): Promise<OrganizationMutationResult> {
      try {
        const { organization } = await authorize(
          organizationId,
          actor,
          "withdraw",
        );
        const next = await repository.save(
          {
            ...organization,
            lifecycle: "inactive",
            stewardship: "unclaimed",
            updatedAt: new Date(command.now ?? Date.now()).toISOString(),
            revision: organization.revision + 1,
          },
          mutationOptions(actor, command, ["lifecycle", "stewardship"]),
        );
        return {
          organization: next,
          changedFields: ["lifecycle", "stewardship"],
          publicImpact: "withdrawn",
        };
      } catch (error) {
        throw mapRepositoryError(error, "withdraw", organizationId);
      }
    },
  };
}

/**
 * Static composition entry point for authored-field maintenance. Keeping this
 * adapter named at module scope makes the manifest reference executable while
 * retaining the capability object's repository and policy boundary.
 */
export async function updateOrganizationAuthoredFields(
  organizationId: string,
  actor: OrganizationActor,
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This manifest adapter delegates raw fields to the parsing capability boundary.
  fields: unknown,
  command: Parameters<OrganizationCapabilities["updateAuthoredFields"]>[3],
  repository: OrganizationRepository = createOrganizationRepository(),
): Promise<OrganizationMutationResult> {
  return createOrganizationCapabilities(repository).updateAuthoredFields(
    organizationId,
    actor,
    fields,
    command,
  );
}

/** Static composition entry point for compiling a public Organization view. */
export async function publishOrganizationProjection(
  organizationId: string,
  actor: OrganizationActor,
  options: OrganizationProjectionOptions = {},
  repository: OrganizationRepository = createOrganizationRepository(),
): Promise<ReturnType<typeof buildOrganizationPublicProjection>> {
  return createOrganizationCapabilities(repository).publishOrganization(
    organizationId,
    actor,
    options,
  );
}

/** Standalone public capability for composition roots that do not need writes. */
export async function findPublicOrganization(
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- This public capability validates adapter input before resolving an Organization.
  input: unknown,
  repository: OrganizationPublicRepository = createPublicOrganizationRepository(),
  options: OrganizationProjectionOptions = {},
  readDeadlineMs = DEFAULT_PUBLIC_ORGANIZATION_READ_DEADLINE_MS,
): Promise<FindOrganizationResult> {
  let identifier: string;
  try {
    const candidate =
      typeof input === "object" && input !== null
        ? (input as Record<string, unknown>)["idOrSlug"]
        : input;
    identifier = requiredIdentifier(candidate);
  } catch {
    return { found: false, projection: null };
  }

  const persisted = await boundedRead(
    Promise.resolve().then(() =>
      readPersistedOrganization(identifier, repository),
    ),
    readDeadlineMs,
  );
  if (persisted.status !== "resolved") {
    throw new OrganizationCapabilityError(
      "repository_error",
      "Organization public record could not be read",
      {
        organizationId: identifier,
        cause: persisted.status,
      },
      readFailureOptions(persisted),
    );
  }
  if (persisted.value) {
    const projected = await boundedRead(
      projectPersistedOrganization(persisted.value, repository, options),
      readDeadlineMs,
    );
    if (projected.status !== "resolved") {
      throw new OrganizationCapabilityError(
        "repository_error",
        "Organization public projection could not be read",
        {
          organizationId: persisted.value.id,
          cause: projected.status,
        },
        readFailureOptions(projected),
      );
    }
    if (!projected.value.ok) {
      // A canonical record must remain private when its public projection is
      // unavailable or fails policy. Never replace it with a derived duplicate.
      return { found: false, projection: null };
    }
    return { found: true, projection: projected.value.value };
  }

  const derived = findDerivedPublicOrganization(identifier, {
    readers: options.readers,
  });
  if (!derived) {
    return { found: false, projection: null };
  }
  const projected = projectPublicOrganization(derived, options);
  return projected.ok
    ? { found: true, projection: projected.value }
    : { found: false, projection: null };
}

/** Standalone authorization seam useful to route tests and integration roots. */
export async function authorizeOrganizationCapability(
  organizationId: string,
  actor: OrganizationActor,
  operation: OrganizationOperation,
  repository: OrganizationRepository = createOrganizationRepository(),
): Promise<OrganizationRecordV1> {
  const organization = await repository.get(requiredIdentifier(organizationId));
  if (!organization) {
    throw new OrganizationCapabilityError(
      "not_found",
      "Organization was not found",
      {
        organizationId,
      },
    );
  }
  const grants = await repository.listGrants(organization.id);
  const decision = authorizeOrganizationOperation({
    actor,
    organizationId: organization.id,
    grants,
    operation,
  });
  if (!decision.allowed) {
    throw operationError(operation, organization.id);
  }
  return organization;
}
