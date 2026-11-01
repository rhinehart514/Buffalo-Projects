import type { Metadata } from "next";

// Kept apart from the page so tests can read it without loading next/font.
export const buildSeasonMetadata: Metadata = {
  title: { absolute: "Vision · Buffalo Projects" },
  description:
    "What Buffalo Projects builds next: every Western New York job as open data, a monthly report on who's hiring, and a profile that keeps what you've built.",
  alternates: { canonical: "https://buffaloprojects.com/vision" },
  openGraph: {
    url: "https://buffaloprojects.com/vision",
    title: "What Buffalo Projects is building",
    description: "Buffalo's work, in the open.",
    images: [{ url: "/build-season/og.png", width: 1200, height: 630 }],
  },
};
