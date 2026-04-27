import type { Metadata } from "next";

import { HomeScreen } from "./HomeScreen";
import type { BuilderShowcaseData } from "./HomeScreen";

import {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/acceleratorService";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";

export const metadata: Metadata = {
  title: "Buffalo Projects",
  description:
    "Your work is the resume. Everything else is theater. Paste a URL, describe what you shipped — no repo required. Buffalo Projects is your project page for everything you build.",
  alternates: { canonical: `${SITE_URL}/home` },
};

const FALLBACK_SHOWCASE: BuilderShowcaseData = {
  name: "Jacob Rhinehart",
  handle: "jacob-rhinehart",
  oneLiner: "Building tools that connect student work to real opportunity.",
  languages: { TypeScript: 52, Python: 24, JavaScript: 14, CSS: 10 },
  projects: [
    { name: "buffalo-platform", meta: "Open accelerator for student builders" },
    { name: "signal-board", meta: "Match opportunities to proof of work" },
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
