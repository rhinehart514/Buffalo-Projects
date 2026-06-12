import type { Metadata } from "next";

import { TargetsScreen } from "./screen";

import { allTargets } from "@/lib/targets";

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Every grant, program, fellowship, competition, and builder room across Western New York in one list — what you can still enter, and the past rounds your work counted toward.";

export const metadata: Metadata = {
  title: "Buffalo Builder Targets — where your work can go next",
  description: DESCRIPTION,
  openGraph: {
    title:
      "Buffalo Builder Targets — where your work can go next — Buffalo Projects",
    description: DESCRIPTION,
    url: `${SITE_URL}/targets`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title:
      "Buffalo Builder Targets — where your work can go next — Buffalo Projects",
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/targets`,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function TargetsPage() {
  // Construct the wall clock HERE, at request time, and thread it into the
  // matcher's normalizer so temporal buckets ('upcoming'/'rolling'/'past') are
  // computed against a fresh `now`, never a stale module-load clock.
  const now = new Date();
  const targets = allTargets(now);

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buffalo builder targets",
    description: DESCRIPTION,
    numberOfItems: targets.length,
    itemListElement: targets.slice(0, 50).map((target, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: target.name,
      url: target.sourceUrl,
    })),
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <TargetsScreen targets={targets} />
    </div>
  );
}
