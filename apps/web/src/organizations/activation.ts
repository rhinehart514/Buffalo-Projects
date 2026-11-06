import "server-only";

import { authoredFields, type OrganizationUpdateCommand } from "./commands";
import { parseOrganizationRecord } from "./contracts";
import { authorizedOrganization, organizationActor } from "./management";
import { canPublishOrganization } from "./policy";
import { buildOrganizationPublicProjection } from "./projections";
import type {
  OrganizationRepository,
  OrganizationRepositoryMutationOptions,
} from "./repository";

import type { NetworkSubject } from "@/lib/http/networkAuth";

export async function activateOrganization(
  id: string,
  subject: NetworkSubject,
  command: OrganizationUpdateCommand,
  repository: OrganizationRepository,
) {
  const managed = await authorizedOrganization(
    id,
    subject,
    "withdraw",
    repository,
  );
  if (!managed || managed.role !== "owner") {
    return { status: "unavailable" } as const;
  }
  if (managed.record.lifecycle !== "inactive") {
    return { status: "not-inactive" } as const;
  }
  if (managed.record.revision !== command.expectedRevision) {
    return { status: "revision-conflict" } as const;
  }

  const now = new Date().toISOString();
  const updates = authoredFields(command);
  const candidateInput = {
    ...managed.record,
    ...updates,
    lifecycle: "active",
    updatedAt: now,
    revision: managed.record.revision + 1,
  };
  const candidate = parseOrganizationRecord(candidateInput);
  const grants = await repository.listGrants(managed.record.id);
  if (!canPublishOrganization(organizationActor(subject), candidate, grants)) {
    return { status: "not-publishable" } as const;
  }
  const changedFields = ["lifecycle", ...Object.keys(updates)].filter(
    (field, index, fields) => fields.indexOf(field) === index,
  );
  const saveOptions = {
    actorId: subject.uid,
    expectedRevision: command.expectedRevision,
    reason: command.reason,
    changedFields,
    requestId: command.requestId,
  } satisfies OrganizationRepositoryMutationOptions;
  const organization = await repository.save(candidate, saveOptions);
  const [connectedSources, resolutions] = await Promise.all([
    repository.listSourceConnections(organization.id),
    repository.listIdentityResolutions(),
  ]);
  const projection = buildOrganizationPublicProjection(organization, {
    connectedSources,
    resolutions,
  });
  return { status: "activated", organization, projection } as const;
}
