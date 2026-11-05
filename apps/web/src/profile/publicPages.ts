import { listPublicBuilderDirectory } from "@/composition/publicBuilderDirectory";
import type { PublicPageDescriptor } from "@/lib/publicPages";

/** Only deliberately published, listed Builders with public work are indexed. */
export async function builderPublicPages(): Promise<PublicPageDescriptor[]> {
  const builders = await listPublicBuilderDirectory().catch(() => []);
  return [
    ...(builders.length
      ? [
          {
            path: "/builders",
            changeFrequency: "weekly" as const,
            priority: 0.6,
          },
        ]
      : []),
    ...builders.map((builder) => ({
      path: `/b/${encodeURIComponent(builder.handle)}`,
      lastModified: builder.lastActiveAt?.toISOString(),
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
