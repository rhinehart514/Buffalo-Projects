export const NETWORK_RESOURCE_TYPES = [
  "organization",
  "space",
  "cohort",
] as const;
export type ManagedNetworkResourceType =
  (typeof NETWORK_RESOURCE_TYPES)[number];
export interface ManagedNetworkResourceDescriptor {
  readonly collection: string;
  readonly subjectField: "subjectKind" | "subjectType";
  readonly resourceIdField: "organizationId" | "spaceId" | "resourceId";
}
