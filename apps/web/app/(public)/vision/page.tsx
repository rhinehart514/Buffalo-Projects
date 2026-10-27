import type { Metadata } from "next";

import { buildSeasonMetadata } from "./metadata";
import { BuildSeasonView } from "./View";

export const metadata: Metadata = buildSeasonMetadata;

// The numbers and postings come from the published snapshot, which every
// data refresh redeploys.
export const dynamic = "force-static";

export default function BuildSeasonPage() {
  return <BuildSeasonView />;
}
