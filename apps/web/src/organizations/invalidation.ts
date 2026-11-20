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
    // Job pages cache for a day and show what Organizations say about their
    // roles (closed, answered, posted). Organization edits are rare, so
    // clearing every job page is cheaper than tracking which roles changed.
    revalidatePath("/jobs/[jobId]", "page");
  } catch {
    // Unit tests and dynamic handlers may not have a Next cache context.
  }
}

export function invalidateOrganizationPublicReads(): void {
  invalidatePublicReadModel("organizations", "organizationRecord");
}

/**
 * After something shown on an Organization's page changes without its record
 * changing (a credit confirmed or taken back). The page itself is also
 * bounded by its five-minute revalidation.
 */
export function invalidateOrganizationById(organizationId: string): void {
  try {
    invalidateOrganizationPublicReads();
    revalidateTag(`organization:${organizationId}`);
  } catch {
    // Unit tests and dynamic handlers may not have a Next cache context.
  }
}
