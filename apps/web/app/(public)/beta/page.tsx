import type { Metadata } from "next";

import { FILM } from "./film";
import { betaMetadata } from "./metadata";

import { profilesBetaOpen } from "@/domain/profilesBeta";
import { serializeJsonLd, webPageJsonLd } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { JoinPage } from "@/waitlist/ui/JoinPage";

export const metadata: Metadata = betaMetadata;

const structuredData = webPageJsonLd({
  url: `${PUBLIC_SITE_URL}/beta`,
  name: "Join the builders beta",
  description: String(betaMetadata.description),
});

export default function BetaPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <JoinPage film={FILM} open={profilesBetaOpen()} />
    </>
  );
}
