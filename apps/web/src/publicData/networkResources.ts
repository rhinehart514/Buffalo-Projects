import {
  NETWORK_RESOURCE_TYPES,
  type ManagedNetworkResourceType,
  type ManagedNetworkResourceDescriptor,
} from "./managedResourceContract";

import { organizationManagementDescriptor } from "@/organizations/managementDescriptor";

export const NETWORK_RESOURCES = {
  organization: organizationManagementDescriptor,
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
