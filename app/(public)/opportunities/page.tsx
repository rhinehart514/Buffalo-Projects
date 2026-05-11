import type { Metadata } from "next";

import { OpportunitiesBoard } from "./OpportunitiesBoard";

export const metadata: Metadata = {
  title: "Opportunities — Buffalo",
  description:
    "Proof-aware internships, grants, mentorships, and programs where students can route the work they have already proven.",
  openGraph: {
    title: "Opportunities — Buffalo",
    description:
      "Proof-aware opportunities for students with work they can show.",
  },
};

export default function OpportunitiesPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buffalo Opportunities",
    description:
      "Proof-aware opportunities for students with work they can show.",
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <OpportunitiesBoard />
    </>
  );
}
