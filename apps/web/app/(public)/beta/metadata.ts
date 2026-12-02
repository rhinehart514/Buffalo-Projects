import type { Metadata } from "next";

import { publicPage } from "./publicPage";

import { publicPageMetadata } from "@/lib/publicPages";

const DESCRIPTION =
  "Buffalo Projects keeps the record of what you're making: where it stands, checked every night, and what you need. Private until you publish it. Free; join the beta with your email.";

// Kept apart from the page so tests read it without rendering the screen.
export const betaMetadata: Metadata = publicPageMetadata({
  title: { absolute: "Join the builders beta · Buffalo Projects" },
  description: DESCRIPTION,
  path: publicPage.path,
  robots: { index: true, follow: true },
  share: {
    title: "What you're making, kept true in one place.",
    description: DESCRIPTION,
    image: {
      url: "/images/release/bring-your-project.png",
      width: 1254,
      height: 1254,
      alt: "The Buffalo rocket lifts above an open project notebook.",
    },
  },
});
