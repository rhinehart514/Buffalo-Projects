import type { Metadata } from "next";

import { HomeScreen } from "./(public)/home/HomeScreen";

export const metadata: Metadata = {
  title: "Buffalo Projects — Build in Public, Together",
  description:
    "See what Buffalo is building, add your project in seconds, and join a community shipping in public.",
  openGraph: {
    title: "Buffalo Projects — Build in Public, Together",
    description:
      "Document your project, discover other builders, and publish in under two minutes.",
    url: "https://buffaloprojects.com/",
    siteName: "Buffalo Projects",
    images: [
      {
        url: "https://buffaloprojects.com/og.png",
        width: 1200,
        height: 630,
        alt: "Buffalo Projects",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Build in Public, Together",
    description:
      "See what Buffalo is building, add your project in seconds, and join the community.",
    images: ["https://buffaloprojects.com/og.png"],
  },
};

export default function LandingPage() {
  return <HomeScreen />;
}
