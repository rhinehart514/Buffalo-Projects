import type { Metadata } from "next";

import { EarlyAccess } from "./screen";

import { publicPageMetadata } from "@/lib/publicPages";

export const metadata: Metadata = publicPageMetadata({
  robots: { index: false, follow: false },
  title: { absolute: "More to work with · Buffalo Projects early access" },
  description:
    "We’re bringing Lightcast data into Buffalo Projects. Join early testing to help people connect their experience to work and learning in Buffalo.",
  alternates: { canonical: "/early-access" },
  openGraph: {
    title: "More to work with.",
    description:
      "Lightcast data is coming to Buffalo Projects. Expanding early testing with local organizations.",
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
