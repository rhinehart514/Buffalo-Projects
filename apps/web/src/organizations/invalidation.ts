import { revalidatePath, revalidateTag } from "next/cache";

import { organizationPath } from "@/lib/pagePaths";
import { invalidatePublicReadModel } from "@/lib/publicReadCache";
import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";
import { expireOrganizationRecordWindow } from "@/organizationRecord/said";

/**
 * The pages and reads that show an Organization. Every job page
 * caches for a day and shows what Organizations say about their roles;
 * edits are rare, so clearing them all beats tracking which roles changed.
 */
export function organizationProjectionPaths(
  organization: Pick<OrganizationRecordV1, "id" | "slug">,
): ReadonlyArray<readonly [string, ("page" | "layout")?]> {
  return [
    ["/organizations"],
    [organizationPath(organization.slug)],
    [`/api/organizations/${organization.slug}`],
    [`/api/organizations/${organization.id}`],
    // Cache tags carry the route group: "/jobs/[jobId]" matched no page.
    ["/(utilities)/jobs", "layout"],
  ];
}

/** Invalidate only after a repository operation has committed successfully. */
export function invalidateOrganizationProjection(
  organization: OrganizationRecordV1,
): void {
  expireOrganizationRecordWindow();
  try {
    invalidateOrganizationPublicReads();
    revalidateTag(`organization:${organization.id}`, { expire: 0 });
    for (const [path, type] of organizationProjectionPaths(organization)) {
      revalidatePath(path, type);
    }
  } catch {
    // Unit tests and dynamic handlers may not have a Next cache context.
  }
}

export function invalidateOrganizationPublicReads(): void {
  invalidatePublicReadModel("organizations", "organizationRecord");
}
