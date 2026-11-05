import { listPublicSpaceProjections } from "@/composition/publicSpaces";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export const spaceIndexPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Spaces overview",
      description: "Lists only operator-approved active Spaces.",
    },
    agents: { label: "Spaces overview" },
  },
  path: "/spaces",
  lastModified: "2026-10-23",
  changeFrequency: "monthly",
  priority: 0.7,
};
export async function spacePublicPages(): Promise<PublicPageDescriptor[]> {
  return (await listPublicSpaceProjections()).map((space) => ({
    path: `/spaces/${space.slug}`,
    lastModified: space.updatedAt,
    changeFrequency: "weekly",
    priority: 0.65,
  }));
}

export function spaceDiscoveryPages(): PublicPageDescriptor[] {
  return [
    spaceIndexPage,
    {
      path: "/spaces/469-franklin",
      discovery: {
        llms: {
          label: "469 Franklin flagship Space and planning",
          description: "Planning context for 469 Franklin Makerspace.",
        },
        agents: { label: "469 Franklin flagship Space and planning" },
      },
    },
  ];
}
