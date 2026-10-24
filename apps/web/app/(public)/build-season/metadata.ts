import type { Metadata } from "next";

// Kept apart from the page so tests can read it without loading next/font.
export const buildSeasonMetadata: Metadata = {
  title: { absolute: "Build Season 2027 · Buffalo Projects" },
  description:
    "Real projects for Western New York builders. Your work is the application. Get on the list; details come in spring.",
  openGraph: {
    title: "Build Season 2027",
    description: "Your work is the application.",
    images: [{ url: "/build-season/og.png", width: 1200, height: 630 }],
  },
};
