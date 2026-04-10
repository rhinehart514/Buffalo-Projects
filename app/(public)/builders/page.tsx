import type { Metadata } from "next";

import { BuilderDirectory } from "./BuilderDirectory";

import { listPublicBuilders } from "@/services/acceleratorService";

export const metadata: Metadata = {
  title: "Builders | Buffalo",
  description:
    "Discover builders who are shipping real work. Browse by skills, track, and activity.",
};

export const revalidate = 300; // 5 minutes

export default async function BuildersPage() {
  const builders = await listPublicBuilders();

  return <BuilderDirectory builders={builders} />;
}
