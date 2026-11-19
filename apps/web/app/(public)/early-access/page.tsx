import type { Metadata } from "next";

import { EarlyAccess } from "./screen";

import { publicPageMetadata } from "@/lib/publicPages";

export const metadata: Metadata = publicPageMetadata({
  robots: { index: false, follow: false },
  title: { absolute: "Test new tools with Buffalo Projects" },
  description:
    "Buffalo Projects tries new sources and tools with a few local organizations before anything goes public. Ask to take part.",
  alternates: { canonical: "/early-access" },
  openGraph: {
    title: "Test new tools with Buffalo Projects",
    description:
      "Buffalo Projects tries new sources and tools with a few local organizations before anything goes public.",
    images: [
      {
        url: "/images/release/bring-your-project.png",
        width: 1254,
        height: 1254,
        alt: "The Buffalo rocket lifts above an open project notebook.",
      },
    ],
  },
});

export default function EarlyAccessPage() {
  return <EarlyAccess />;
}
