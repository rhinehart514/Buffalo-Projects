import { NETWORK_RESOURCES } from "./networkResources";
export type NetworkManagedResourceType = "organization" | "space" | "cohort";

export interface ManagedGrantSubject {
  readonly subjectKind: string | null;
  readonly subjectType: string | null;
}

/**
 * Management discovery is a person-facing surface. A matching identifier is
 * insufficient because services and Organizations can occupy other grant
 * subject namespaces.
 */
export function isPersonManagedGrant(
  resourceType: NetworkManagedResourceType,
  subject: ManagedGrantSubject,
): boolean {
  return subject[NETWORK_RESOURCES[resourceType].subjectField] === "person";
}
