import type { Metadata } from "next";

import { publicPage } from "./publicPage";

import { publicPageMetadata } from "@/lib/publicPages";

// Kept apart from the page so tests can read it without loading next/font.
export const buildSeasonMetadata: Metadata = publicPageMetadata({
  title: { absolute: "Vision: what Buffalo Projects is building next" },
  description:
    "What Buffalo Projects builds next: every Western New York job as open data, a monthly report on who's hiring, and a profile that keeps what you've built.",
  path: publicPage.path,
  openGraph: {
    url: "https://buffaloprojects.com/vision",
    title: "What Buffalo Projects is building",
    description: "Buffalo's work, in the open.",
    images: [{ url: "/build-season/og.png", width: 1200, height: 630 }],
  },
});
