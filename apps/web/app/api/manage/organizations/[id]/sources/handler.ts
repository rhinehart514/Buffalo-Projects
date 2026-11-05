import { createHash } from "node:crypto";

import { z } from "zod";

import {
  organizationVerifiedEmailResponse,
  authorizedOrganization,
  capabilitiesForOrganization,
  invalidateOrganizationProjection,
  mapOrganizationError,
  organizationRepository,
  unavailableResponse,
  unauthorizedResponse,
} from "../../_shared";

import { readJsonRecord as readJsonObject } from "@/lib/http/body";
import { verifyNetworkSubject as authenticateOrganizationSubject } from "@/lib/http/networkAuth";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import type { OrganizationCapabilities } from "@/organizations/capabilities";
import {
  parseOrganizationSourceConnection,
  type OrganizationRecordV1,
  type OrganizationSourceConnectionV1,
} from "@/organizations/contracts";
import type { OrganizationRepository } from "@/organizations/repository";

export interface SourceRouteContext {
  readonly params: Promise<{ id: string }>;
}

export interface OrganizationSourceRouteDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly repository: OrganizationRepository;
  readonly capabilities: Pick<OrganizationCapabilities, "connectSource">;
  readonly invalidate: (organization: OrganizationRecordV1) => void;
  readonly now: () => string;
}

const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//iu.test(value), "URL must use HTTP or HTTPS")
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return !parsed.username && !parsed.password;
    } catch {
      return false;
    }
  }, "URL credentials are not allowed");

const sourceDomainSchema = z.enum([
  "organizations",
  "jobs",
  "events",
  "spaces",
  "cohorts",
]);

export const sourceConnectionCommandSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
    reason: z.string().trim().min(1).max(500),
    requestId: z.string().trim().min(1).max(200).optional(),
    sourceId: z.string().trim().min(1).max(200),
    canonicalUrl: httpUrlSchema,
    sourceOwnerName: z.string().trim().min(1).max(240),
    acquisitionMethod: z.string().trim().min(1).max(200),
    rights: z.string().trim().min(1).max(1_000),
    supportedDomains: z.array(sourceDomainSchema).min(1).max(10),
  })
  .strict();

export const sourceDisconnectionCommandSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
    reason: z.string().trim().min(1).max(500),
    requestId: z.string().trim().min(1).max(200).optional(),
    sourceId: z.string().trim().min(1).max(200),
  })
  .strict();

type SourceConnectionCommand = z.infer<typeof sourceConnectionCommandSchema>;
type SourceDisconnectionCommand = z.infer<
  typeof sourceDisconnectionCommandSchema
>;

function connectionId(sourceId: string): string {
  const digest = createHash("sha256").update(sourceId).digest("hex");
  return `source-connection:${digest}`;
}

function connectionMutationReference(command: SourceConnectionCommand): string {
  const payload = {
    operation: "connect",
    reason: command.reason,
    sourceId: command.sourceId,
    canonicalUrl: command.canonicalUrl,
    sourceOwnerName: command.sourceOwnerName,
    acquisitionMethod: command.acquisitionMethod,
    rights: command.rights,
    supportedDomains: command.supportedDomains,
  };
  const digest = createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
  return `source-operation:${digest}`;
}

function disconnectionMutationReference(
  command: SourceDisconnectionCommand,
): string {
  const payload = {
    operation: "disconnect",
    reason: command.reason,
    sourceId: command.sourceId,
  };
  const digest = createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
  return `source-operation:${digest}`;
}

function connectionForCommand(
  organizationId: string,
  command: SourceConnectionCommand,
  existing: OrganizationSourceConnectionV1 | undefined,
  now: string,
): OrganizationSourceConnectionV1 {
  return parseOrganizationSourceConnection({
    schemaVersion: 1,
    id: existing?.id ?? connectionId(command.sourceId),
    organizationId,
    sourceId: command.sourceId,
    canonicalUrl: command.canonicalUrl,
    sourceOwnerName: command.sourceOwnerName,
    acquisitionMethod: command.acquisitionMethod,
    rights: command.rights,
    supportedDomains: command.supportedDomains,
    status: "active",
    // A connection declaration is not a freshness attestation. The source
    // owner can add a checked timestamp through a future source adapter.
    checkedAt: null,
    failureReason: null,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    revision: existing ? existing.revision + 1 : 0,
  });
}

function withdrawnConnection(
  existing: OrganizationSourceConnectionV1,
  now: string,
): OrganizationSourceConnectionV1 {
  return parseOrganizationSourceConnection({
    ...existing,
    status: "withdrawn",
    failureReason: null,
    updatedAt: now,
    revision: existing.revision + 1,
  });
}

interface SourceMutationOptions {
  readonly expectedRevision: number;
  readonly reason: string;
  readonly sourceReferences: readonly string[];
  requestId?: string;
}

function connectMutationOptions(
  command: SourceConnectionCommand,
): SourceMutationOptions {
  const options: SourceMutationOptions = {
    expectedRevision: command.expectedRevision,
    reason: command.reason,
    sourceReferences: [connectionMutationReference(command)],
  };
  if (command.requestId !== undefined) {
    options.requestId = command.requestId;
  }
  return options;
}

function disconnectMutationOptions(
  command: SourceDisconnectionCommand,
): SourceMutationOptions {
  const options: SourceMutationOptions = {
    expectedRevision: command.expectedRevision,
    reason: command.reason,
    sourceReferences: [disconnectionMutationReference(command)],
  };
  if (command.requestId !== undefined) {
    options.requestId = command.requestId;
  }
  return options;
}

function requestConflict(): Response {
  return privateJson(
    {
      error:
        "This request id was already used for a different source operation",
    },
    409,
  );
}

async function priorRequestMatches(
  organizationId: string,
  requestId: string | undefined,
  sourceReference: string,
  repository: OrganizationRepository,
): Promise<boolean | null> {
  if (requestId === undefined) {
    return null;
  }
  const priorRevision = (await repository.listRevisions(organizationId))
    .filter((revision) => revision.requestId === requestId)
    .at(-1);
  if (!priorRevision) {
    return null;
  }
  return priorRevision.sourceReferences.includes(sourceReference);
}

async function readSources(
  request: Request,
  identifier: string,
  dependencies: OrganizationSourceRouteDependencies,
): Promise<Response> {
  const subject = await dependencies.authenticate(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  try {
    const managed = await authorizedOrganization(
      identifier,
      subject,
      "read",
      dependencies.repository,
    );
    if (!managed) {
      return unavailableResponse();
    }
    return privateJson({
      ok: true,
      organizationId: managed.record.id,
      revision: managed.record.revision,
      sources: await dependencies.repository.listSourceConnections(
        managed.record.id,
      ),
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}

async function connectSource(
  request: Request,
  identifier: string,
  dependencies: OrganizationSourceRouteDependencies,
): Promise<Response> {
  const subject = await dependencies.authenticate(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const verification = organizationVerifiedEmailResponse(subject);
  if (verification) {
    return verification;
  }

  let command: SourceConnectionCommand;
  try {
    command = sourceConnectionCommandSchema.parse(
      await readJsonObject(request),
    );
  } catch (error) {
    return mapOrganizationError(error);
  }

  try {
    const managed = await authorizedOrganization(
      identifier,
      subject,
      "connect-source",
      dependencies.repository,
    );
    if (!managed) {
      return unavailableResponse();
    }

    const existingSources = await dependencies.repository.listSourceConnections(
      managed.record.id,
    );
    const existing = existingSources.find(
      (source) => source.sourceId === command.sourceId,
    );
    const options = connectMutationOptions(command);
    const sourceReference = connectionMutationReference(command);
    const prior = await priorRequestMatches(
      managed.record.id,
      command.requestId,
      sourceReference,
      dependencies.repository,
    );
    if (prior === false) {
      return requestConflict();
    }
    if (prior === true && existing) {
      return privateJson({
        ok: true,
        organization: managed.record,
        source: existing,
        revision: managed.record.revision,
        changedFields: ["sources"],
        publicImpact: "unchanged",
      });
    }

    const connection = connectionForCommand(
      managed.record.id,
      command,
      existing,
      dependencies.now(),
    );
    const result = await dependencies.capabilities.connectSource(
      managed.record.id,
      { subjectId: subject.uid, kind: "person" },
      connection,
      options,
    );
    dependencies.invalidate(result.organization);
    return privateJson({
      ok: true,
      organization: result.organization,
      source: result.source,
      revision: result.organization.revision,
      changedFields: result.changedFields,
      publicImpact: "changed",
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}

async function disconnectSource(
  request: Request,
  identifier: string,
  dependencies: OrganizationSourceRouteDependencies,
): Promise<Response> {
  const subject = await dependencies.authenticate(request);
  if (!subject) {
    return unauthorizedResponse();
  }
  const verification = organizationVerifiedEmailResponse(subject);
  if (verification) {
    return verification;
  }

  let command: SourceDisconnectionCommand;
  try {
    command = sourceDisconnectionCommandSchema.parse(
      await readJsonObject(request),
    );
  } catch (error) {
    return mapOrganizationError(error);
  }

  try {
    const managed = await authorizedOrganization(
      identifier,
      subject,
      "connect-source",
      dependencies.repository,
    );
    if (!managed) {
      return unavailableResponse();
    }
    const existing = (
      await dependencies.repository.listSourceConnections(managed.record.id)
    ).find((source) => source.sourceId === command.sourceId);
    if (!existing) {
      return privateJson({ error: "Source connection is unavailable" }, 404);
    }
    const options = disconnectMutationOptions(command);
    const sourceReference = disconnectionMutationReference(command);
    const prior = await priorRequestMatches(
      managed.record.id,
      command.requestId,
      sourceReference,
      dependencies.repository,
    );
    if (prior === false) {
      return requestConflict();
    }
    if (prior === true) {
      return privateJson({
        ok: true,
        organization: managed.record,
        source: existing,
        revision: managed.record.revision,
        changedFields: ["sources"],
        publicImpact: "unchanged",
      });
    }
    const result = await dependencies.capabilities.connectSource(
      managed.record.id,
      { subjectId: subject.uid, kind: "person" },
      withdrawnConnection(existing, dependencies.now()),
      options,
    );
    dependencies.invalidate(result.organization);
    return privateJson({
      ok: true,
      organization: result.organization,
      source: result.source,
      revision: result.organization.revision,
      changedFields: result.changedFields,
      publicImpact: "changed",
    });
  } catch (error) {
    return mapOrganizationError(error);
  }
}

export function createOrganizationSourceHandlers(
  dependencies: OrganizationSourceRouteDependencies,
): {
  readonly GET: (
    request: Request,
    context: SourceRouteContext,
  ) => Promise<Response>;
  readonly POST: (
    request: Request,
    context: SourceRouteContext,
  ) => Promise<Response>;
  readonly DELETE: (
    request: Request,
    context: SourceRouteContext,
  ) => Promise<Response>;
} {
  return {
    async GET(request, context) {
      const { id } = await context.params;
      return readSources(request, id, dependencies);
    },
    async POST(request, context) {
      const { id } = await context.params;
      return connectSource(request, id, dependencies);
    },
    async DELETE(request, context) {
      const { id } = await context.params;
      return disconnectSource(request, id, dependencies);
    },
  };
}

export function productionOrganizationSourceHandlers(): ReturnType<
  typeof createOrganizationSourceHandlers
> {
  const repository = organizationRepository();
  const dependencies = {
    authenticate: authenticateOrganizationSubject,
    repository,
    capabilities: capabilitiesForOrganization(repository),
    invalidate: invalidateOrganizationProjection,
    now: () => new Date().toISOString(),
  } satisfies OrganizationSourceRouteDependencies;
  return createOrganizationSourceHandlers(dependencies);
}
