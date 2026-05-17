import type { Metadata } from "next";

import { OpportunitiesBoard } from "./OpportunitiesBoard";

export const metadata: Metadata = {
  title: "Opportunities — Buffalo",
  description:
    "Project-aware internships, grants, mentorships, and programs where students can route work they can actually show.",
  openGraph: {
    title: "Opportunities — Buffalo",
    description:
      "Project-aware opportunities for students with work they can show.",
  },
};

export default function OpportunitiesPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buffalo Opportunities",
    description:
      "Project-aware opportunities for students with work they can show.",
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
