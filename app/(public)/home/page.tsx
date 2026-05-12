import type { Metadata } from "next";

import { HomeScreen } from "./HomeScreen";
import type { BuilderShowcaseData } from "./HomeScreen";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";

export const metadata: Metadata = {
  title: "Buffalo Projects",
  description:
    "Buffalo Projects is an open-source proof accelerator for students turning projects, progress, evidence, and outcomes into proof people can inspect and share.",
  alternates: { canonical: `${SITE_URL}/home` },
};

const FALLBACK_SHOWCASE: BuilderShowcaseData = {
  name: "Jacob Rhinehart",
  handle: "jacob-rhinehart",
  oneLiner: "Building inspectable proof from real student projects.",
  languages: { TypeScript: 52, Python: 24, JavaScript: 14, CSS: 10 },
  projects: [
    {
      name: "buffalo-proof-studio",
      meta: "Project-backed profiles with evidence, milestones, and share links.",
    },
    {
      name: "signal-board",
      meta: "Turns shipped work into clear proof a reviewer can inspect.",
    },
  ],
  vouches: [
    {
      text: "Showed up consistently and made the work easy to follow.",
      author: "Laney F., Product",
    },
  ],
};

async function getShowcase(): Promise<BuilderShowcaseData> {
  try {
    const { getBuilderByHandle, getBuilderProjects, getVouchesForBuilder } =
      await import("@/services/acceleratorService");

    const builder = await getBuilderByHandle("jacob-rhinehart", {
      includePrivate: false,
    });
    if (!builder) {
      return FALLBACK_SHOWCASE;
    }
    const [projects, vouches] = await Promise.all([
      getBuilderProjects(builder.uid),
      getVouchesForBuilder(builder.uid),
    ]);
    return {
      name: builder.name,
      handle: "jacob-rhinehart",
      oneLiner: builder.oneLiner,
      avatarUrl: builder.avatarUrl,
      languages: builder.githubStats?.languages,
      projects: projects
        .filter((p) => p.privacy === "public")
        .slice(0, 2)
        .map((p) => ({ name: p.title || p.id, meta: p.description || "" })),
      vouches: vouches
        .filter((v) => v.text)
        .slice(0, 1)
        .map((v) => ({
          text: v.text!,
          author: `${v.authorName}${v.authorRole ? `, ${v.authorRole}` : ""}`,
        })),
    };
  } catch {
    return FALLBACK_SHOWCASE;
  }
}

export default async function HomePage() {
  const showcase = await getShowcase();
  return <HomeScreen variant="compressed" showcase={showcase} />;
}
