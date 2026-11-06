import type { ManagedNetworkResourceDescriptor } from "@/publicData/managedResourceContract";

export const spaceManagementDescriptor = {
  collection: "spacesV2",
  subjectField: "subjectKind",
  resourceIdField: "spaceId",
} as const satisfies ManagedNetworkResourceDescriptor;
