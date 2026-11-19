import type { Metadata } from "next";

import { buildSeasonMetadata } from "./metadata";
import { BuildSeasonView } from "./View";

import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";

export const metadata: Metadata = buildSeasonMetadata;

// The numbers and postings come from the published snapshot, which every
// data refresh redeploys.
export const dynamic = "force-static";

const structuredData = webPageJsonLd({
  url: `${PUBLIC_SITE_URL}/vision`,
  name: "What Buffalo Projects is building",
  description: String(buildSeasonMetadata.description),
});

export default function BuildSeasonPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <BuildSeasonView />
    </>
  );
}
