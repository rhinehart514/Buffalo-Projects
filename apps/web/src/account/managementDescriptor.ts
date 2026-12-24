import type { ManagedNetworkResourceDescriptor } from "./managedResourceContract";

import { ORGANIZATIONS_COLLECTION } from "@/organizationRecord/storagePaths";

export const organizationManagementDescriptor = {
  collection: ORGANIZATIONS_COLLECTION,
  subjectField: "subjectKind",
  resourceIdField: "organizationId",
} as const satisfies ManagedNetworkResourceDescriptor;
