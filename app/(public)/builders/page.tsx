import type { Metadata } from "next";

import { BuilderDirectory } from "./BuilderDirectory";

import { listPublicBuilders } from "@/services/acceleratorService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Builders — Buffalo Projects",
  description:
    "Browse builders and their projects in the Buffalo Projects community.",
};

export default async function BuildersPage() {
  let publicBuilders: {
    handle: string;
    name: string;
    projectTitle: string;
    track: "builder" | "operator";
    tags: string[];
    avatarUrl: string | null;
    mode: "solo" | "cohort" | "alumni";
    lastActiveAt: string | null;
  }[] = [];

  try {
    const builders = await listPublicBuilders();
    publicBuilders = builders.map((b) => ({
      handle: b.handle,
      name: b.name,
      projectTitle: b.projectTitle,
      track: b.track,
      tags: b.tags,
      avatarUrl: b.avatarUrl ?? null,
      mode: b.mode,
      lastActiveAt: b.lastActiveAt ? b.lastActiveAt.toISOString() : null,
    }));
  } catch (err) {
    // Log the actual error — silent failures mask missing Firestore indexes
    console.error("Failed to load builders:", err);
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buffalo Projects Builders",
    description:
      "Builders and their projects in the Buffalo Projects community.",
    numberOfItems: publicBuilders.length,
    itemListElement: publicBuilders.map((b, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `https://buffaloprojects.com/b/${b.handle}`,
      name: b.name,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BuilderDirectory initialBuilders={publicBuilders} />
    </>
  );
}
