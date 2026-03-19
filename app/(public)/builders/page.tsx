import type { Metadata } from "next";

import { BuilderDirectory } from "./BuilderDirectory";

import { listPublicBuilders } from "@/services/acceleratorService";

export const metadata: Metadata = {
  title: "Builders — Buffalo Projects",
  description:
    "Browse builders and their projects in the Buffalo Projects community.",
};

export default async function BuildersPage() {
  const builders = await listPublicBuilders();
  const publicBuilders = builders.map((b) => ({
    handle: b.handle,
    name: b.name,
    projectTitle: b.projectTitle,
    track: b.track,
    tags: b.tags,
    avatarUrl: b.avatarUrl ?? null,
    mode: b.mode,
  }));

  return <BuilderDirectory initialBuilders={publicBuilders} />;
}
