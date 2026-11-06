import {
  NETWORK_RESOURCE_TYPES,
  type ManagedNetworkResourceType,
  type ManagedNetworkResourceDescriptor,
} from "./managedResourceContract";

import { cohortManagementDescriptor } from "@/cohorts/managementDescriptor";
import { organizationManagementDescriptor } from "@/organizations/managementDescriptor";
import { spaceManagementDescriptor } from "@/spaces/managementDescriptor";

export const NETWORK_RESOURCES = {
  organization: organizationManagementDescriptor,
  space: spaceManagementDescriptor,
  cohort: cohortManagementDescriptor,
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
