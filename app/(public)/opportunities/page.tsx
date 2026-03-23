import type { Metadata } from "next";

import { OpportunitiesBoard } from "./OpportunitiesBoard";

export const metadata: Metadata = {
  title: "Opportunities — Buffalo Projects",
  description:
    "Internships, jobs, grants, mentorships, and more from the Buffalo Projects community. Find opportunities that match what you're building.",
  openGraph: {
    title: "Opportunities — Buffalo Projects",
    description:
      "Internships, jobs, grants, mentorships, and more from the Buffalo Projects community.",
  },
};

export default function OpportunitiesPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buffalo Projects Opportunities",
    description:
      "Internships, jobs, grants, mentorships, and more from the Buffalo Projects community.",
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
