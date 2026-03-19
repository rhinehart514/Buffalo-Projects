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
    }));
  } catch {
    // Firestore index may not exist yet — render empty state
  }

  return <BuilderDirectory initialBuilders={publicBuilders} />;
}
