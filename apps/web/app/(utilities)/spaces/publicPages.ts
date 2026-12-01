import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import type { PublicPageDescriptor } from "@/lib/publicPages";

/** Operator-approved Spaces with their own page. None is published today. */
export async function spacePublicPages(): Promise<PublicPageDescriptor[]> {
  return (await listPublicSpaceProjections()).map((space) => ({
    path: `/spaces/${space.slug}`,
    lastModified: space.updatedAt,
    changeFrequency: "weekly",
    priority: 0.65,
  }));
}
