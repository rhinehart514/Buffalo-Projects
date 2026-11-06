import type { ManagedNetworkResourceDescriptor } from "@/publicData/managedResourceContract";

export const cohortManagementDescriptor = {
  collection: "cohortsV2",
  subjectField: "subjectType",
  resourceIdField: "resourceId",
} as const satisfies ManagedNetworkResourceDescriptor;
