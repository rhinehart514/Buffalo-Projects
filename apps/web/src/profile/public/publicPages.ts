import type { PublicPageDescriptor } from "@/lib/publicPages";
import type { BuilderCard } from "@/projectRecord/publicRead";

async function readDirectory(): Promise<BuilderCard[]> {
  const [{ readPublicDirectory }, { adminDb }] = await Promise.all([
    import("@/projectRecord/publicRead"),
    import("@/services/firebaseAdmin"),
  ]);
  return readPublicDirectory(adminDb);
}

/**
 * Public builders and their public projects, from the record. A builder is
 * listed only with privacy public and at least one public project, and only
 * while public profiles are open; a project switched private or deleted drops
 * out on the next read.
 */
export async function builderPublicPages(
  read: () => Promise<readonly BuilderCard[]> = readDirectory,
): Promise<PublicPageDescriptor[]> {
  const builders = await read().catch(() => []);
  return [
    {
      path: "/builders",
      changeFrequency: "daily" as const,
      priority: 0.7,
    },
    ...builders.flatMap((builder): PublicPageDescriptor[] => [
      {
        path: builder.path,
        ...(builder.lastSourcedAt
          ? { lastModified: builder.lastSourcedAt }
          : undefined),
        changeFrequency: "daily" as const,
        priority: 0.6,
      },
      ...builder.projects.map((project) => ({
        path: project.path,
        ...(project.lastSourcedAt
          ? { lastModified: project.lastSourcedAt }
          : undefined),
        changeFrequency: "daily" as const,
        priority: 0.5,
      })),
    ]),
  ];
}
