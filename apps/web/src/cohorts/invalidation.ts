import { revalidatePath, revalidateTag } from "next/cache";

import { invalidatePublicReadModel } from "@/lib/publicReadCache";

export function invalidateCohortProjection(
  cohortId: string,
  slug?: string | null,
): void {
  try {
    invalidatePublicReadModel("cohortSessions");
    revalidateTag(`cohort:${cohortId}`);
    revalidatePath("/", "page");
    revalidatePath("/events", "page");
    revalidatePath("/api/cohorts");
    revalidatePath("/api/cohorts/sessions");
    revalidatePath("/events/calendar.ics");
    revalidatePath("/cohorts/[slug]", "page");
    revalidatePath("/organizations/[slug]", "page");
    revalidatePath("/spaces/[slug]", "page");
    revalidateTag(`cohort-public:${cohortId}`);
    revalidatePath(`/api/cohorts/${cohortId}/public`);
    revalidatePath(`/api/cohorts/${cohortId}`);
    if (slug) {
      revalidatePath(`/cohorts/${slug}`);
    }
  } catch (error) {
    console.error("[cohorts] projection invalidation failed", { error });
  }
}
