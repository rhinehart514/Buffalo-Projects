import { revalidatePath, revalidateTag } from "next/cache";

import type { OrganizationRecordV1 } from "./contracts";

import { expireOrganizationRecordWindow } from "@/lib/organizationRecordSync";
import { invalidatePublicReadModel } from "@/lib/publicReadCache";

/** Invalidate only after a repository operation has committed successfully. */
export function invalidateOrganizationProjection(
  organization: OrganizationRecordV1,
): void {
  expireOrganizationRecordWindow();
  try {
    invalidateOrganizationPublicReads();
    revalidateTag(`organization:${organization.id}`);
    revalidatePath("/organizations");
    revalidatePath(`/organizations/${organization.slug}`);
    revalidatePath(`/api/organizations/${organization.slug}`);
    revalidatePath(`/api/organizations/${organization.id}`);
    revalidatePath(`/embed/organizations/${organization.id}`);
  } catch {
    // Unit tests and dynamic handlers may not have a Next cache context.
  }
}

export function invalidateOrganizationPublicReads(): void {
  invalidatePublicReadModel("organizations", "organizationRecord");
}
