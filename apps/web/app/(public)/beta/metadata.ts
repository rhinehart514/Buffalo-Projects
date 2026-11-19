import type { Metadata } from "next";

import { publicPage } from "./publicPage";

import { publicPageMetadata } from "@/lib/publicPages";

const DESCRIPTION =
  "Buffalo Projects is a free profile for whatever you're making. Use it to get hired, enter competitions, and find people to build with. Join the beta with your email.";

// Kept apart from the page so tests read it without rendering the screen.
export const betaMetadata: Metadata = publicPageMetadata({
  title: { absolute: "Join the profiles beta · Buffalo Projects" },
  description: DESCRIPTION,
  path: publicPage.path,
  robots: { index: true, follow: true },
  share: {
    title: "In Buffalo, your work is your network.",
    description: DESCRIPTION,
    image: {
      url: "/images/release/bring-your-project.png",
      width: 1254,
      height: 1254,
      alt: "The Buffalo rocket lifts above an open project notebook.",
    },
  },
});
