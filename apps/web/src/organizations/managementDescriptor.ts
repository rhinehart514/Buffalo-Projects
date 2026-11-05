import { ORGANIZATIONS_COLLECTION } from "@/organizations/storagePaths";
import type { ManagedNetworkResourceDescriptor } from "@/publicData/managedResourceContract";

export const organizationManagementDescriptor = {
  collection: ORGANIZATIONS_COLLECTION,
  subjectField: "subjectKind",
  resourceIdField: "organizationId",
} as const satisfies ManagedNetworkResourceDescriptor;
