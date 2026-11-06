import type { OrganizationRecordV1 } from "./contracts";
import { resolveOrganizationIdentifier } from "./identity";
import {
  authorizeOrganizationOperation,
  type OrganizationActor,
  type OrganizationOperation,
} from "./policy";
import type { OrganizationRepository } from "./repository";

import type { NetworkSubject } from "@/lib/http/networkAuth";

export interface AuthorizedOrganization {
  readonly record: OrganizationRecordV1;
  readonly role: "owner" | "steward" | "viewer";
  readonly operation: OrganizationOperation;
}
export function organizationActor(subject: NetworkSubject): OrganizationActor {
  return {
    subjectId: subject.uid,
    kind: "person",
  };
}

function normalizedIdentifier(identifier: string): string | null {
  try {
    const value = decodeURIComponent(identifier).trim();
    return value && value.length <= 240 && !value.includes("/") ? value : null;
  } catch {
    return null;
  }
}

export async function resolveOrganizationRecord(
  identifier: string,
  repository: OrganizationRepository,
): Promise<OrganizationRecordV1 | null> {
  const normalized = normalizedIdentifier(identifier);
  if (!normalized) {
    return null;
  }
  return resolveOrganizationIdentifier(repository, normalized, "id");
}

/**
 * Resolve and authorize in one helper. A caller without a matching grant gets
 * `null`, the same result as a missing Organization, so management routes do
 * not become an Organization id oracle.
 */
export async function authorizedOrganization(
  identifier: string,
  subject: NetworkSubject,
  operation: OrganizationOperation,
  repository: OrganizationRepository,
): Promise<AuthorizedOrganization | null> {
  const record = await resolveOrganizationRecord(identifier, repository);
  if (!record) {
    return null;
  }
  const grants = await repository.listGrants(record.id);
  const decision = authorizeOrganizationOperation({
    actor: organizationActor(subject),
    organizationId: record.id,
    grants,
    operation,
  });
  if (!decision.allowed || !decision.grant) {
    return null;
  }
  return {
    record,
    role: decision.grant.role,
    operation,
  };
}
