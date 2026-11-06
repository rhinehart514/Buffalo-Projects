import {
  organizationVerifiedEmailResponse,
  capabilitiesForOrganization,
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
import { type OrganizationRecordV1 } from "@/organizations/contracts";
import { invalidateOrganizationProjection } from "@/organizations/invalidation";
import { authorizedOrganization } from "@/organizations/management";
import type { OrganizationRepository } from "@/organizations/repository";
import {
  applyOrganizationSourceCommand,
  sourceConnectionCommandSchema,
  sourceDisconnectionCommandSchema,
  type SourceConnectionCommand,
  type SourceDisconnectionCommand,
} from "@/organizations/sourceCommands";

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

function requestConflict(): Response {
  return privateJson(
    {
      error:
        "This request id was already used for a different source operation",
    },
    409,
  );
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

    const result = await applyOrganizationSourceCommand({
      operation: "connect",
      organization: managed.record,
      subjectId: subject.uid,
      command,
      repository: dependencies.repository,
      capabilities: dependencies.capabilities,
      now: dependencies.now,
      invalidate: dependencies.invalidate,
    });
    if (result.status === "unavailable") {
      return privateJson({ error: "Source connection is unavailable" }, 404);
    }
    if (result.status === "conflict") {
      return requestConflict();
    }
    return privateJson(result.value);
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
    const result = await applyOrganizationSourceCommand({
      operation: "disconnect",
      organization: managed.record,
      subjectId: subject.uid,
      command,
      repository: dependencies.repository,
      capabilities: dependencies.capabilities,
      now: dependencies.now,
      invalidate: dependencies.invalidate,
    });
    if (result.status === "unavailable") {
      return privateJson({ error: "Source connection is unavailable" }, 404);
    }
    if (result.status === "conflict") {
      return requestConflict();
    }
    return privateJson(result.value);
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
