import { revalidatePath, revalidateTag } from "next/cache";

import type { SpaceRecordV1 } from "./contracts";

import { invalidatePublicReadModel } from "@/lib/publicReadCache";

export function invalidateSpaceProjection(space: SpaceRecordV1): void {
  try {
    invalidatePublicReadModel("spaces", "cohortSessions");
    revalidateTag(`space:${space.id}`);
    revalidatePath(`/spaces/${space.slug}`);
    revalidatePath("/", "page");
    revalidatePath("/events", "page");
    revalidatePath("/events/calendar.ics");
    revalidatePath("/cohorts/[slug]", "page");
    revalidatePath(`/api/spaces/${space.slug}`);
  } catch (error) {
    console.error("[spaces] projection invalidation failed", { error });
  }
}
