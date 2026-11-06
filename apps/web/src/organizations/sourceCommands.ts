import { createHash } from "node:crypto";

import { z } from "zod";

import type { OrganizationCapabilities } from "./capabilities";
import {
  parseOrganizationSourceConnection,
  type OrganizationRecordV1,
  type OrganizationSourceConnectionV1,
} from "./contracts";
import type { OrganizationRepository } from "./repository";
import { credentialFreeHttpUrlSchema } from "./urls";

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
    canonicalUrl: credentialFreeHttpUrlSchema,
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

export type SourceConnectionCommand = z.infer<
  typeof sourceConnectionCommandSchema
>;
export type SourceDisconnectionCommand = z.infer<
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

export async function applyOrganizationSourceCommand(input: {
  operation: "connect" | "disconnect";
  organization: OrganizationRecordV1;
  subjectId: string;
  command: SourceConnectionCommand | SourceDisconnectionCommand;
  repository: OrganizationRepository;
  capabilities: Pick<OrganizationCapabilities, "connectSource">;
  now: () => string;
  invalidate: (organization: OrganizationRecordV1) => void;
}) {
  const { command, organization, repository } = input;
  const existing = (
    await repository.listSourceConnections(organization.id)
  ).find((source) => source.sourceId === command.sourceId);
  if (input.operation === "disconnect" && !existing) {
    return { status: "unavailable" } as const;
  }
  const connecting = sourceConnectionCommandSchema.safeParse(command);
  const options =
    input.operation === "connect" && connecting.success
      ? connectMutationOptions(connecting.data)
      : disconnectMutationOptions(command);
  const prior = await priorRequestMatches(
    organization.id,
    command.requestId,
    options.sourceReferences[0]!,
    repository,
  );
  if (prior === false) {
    return { status: "conflict" } as const;
  }
  if (prior === true && existing) {
    return {
      status: "ok",
      value: {
        ok: true,
        organization,
        source: existing,
        revision: organization.revision,
        changedFields: ["sources"],
        publicImpact: "unchanged",
      },
    } as const;
  }
  const connection =
    input.operation === "connect" && connecting.success
      ? connectionForCommand(
          organization.id,
          connecting.data,
          existing,
          input.now(),
        )
      : withdrawnConnection(existing!, input.now());
  const result = await input.capabilities.connectSource(
    organization.id,
    { subjectId: input.subjectId, kind: "person" },
    connection,
    options,
  );
  input.invalidate(result.organization);
  return {
    status: "ok",
    value: {
      ok: true,
      organization: result.organization,
      source: result.source,
      revision: result.organization.revision,
      changedFields: result.changedFields,
      publicImpact: "changed",
    },
  } as const;
}
