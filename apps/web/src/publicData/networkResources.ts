import {
  NETWORK_RESOURCE_TYPES,
  type ManagedNetworkResourceType,
  type ManagedNetworkResourceDescriptor,
} from "./managedResourceContract";

import { organizationManagementDescriptor } from "@/organizations/managementDescriptor";

/**
 * Spaces and Cohorts left the product on December 7, 2026, but their stored
 * grants stay in Firestore, so account deletion still has to find and revoke
 * a person's access in those collections.
 */
const RETIRED_RESOURCES = {
  space: {
    collection: "spacesV2",
    subjectField: "subjectKind",
    resourceIdField: "spaceId",
  },
  cohort: {
    collection: "cohortsV2",
    subjectField: "subjectType",
    resourceIdField: "resourceId",
  },
} as const satisfies Record<string, ManagedNetworkResourceDescriptor>;

export const NETWORK_RESOURCES = {
  organization: organizationManagementDescriptor,
  ...RETIRED_RESOURCES,
} as const satisfies Record<
  ManagedNetworkResourceType,
  ManagedNetworkResourceDescriptor
>;

export function networkResourceTypeForCollection(
  collection: string,
): ManagedNetworkResourceType | null {
  return (
    NETWORK_RESOURCE_TYPES.find(
      (type) => NETWORK_RESOURCES[type].collection === collection,
    ) ?? null
  );
}
