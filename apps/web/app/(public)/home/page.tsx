import type { Metadata } from "next";

import { HomeScreen } from "./HomeScreen";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";

export const metadata: Metadata = {
  title: "Buffalo Projects",
  description:
    "Buffalo Projects helps students turn what they ship into dense proof pages people can inspect and share.",
  alternates: { canonical: `${SITE_URL}/home` },
};

export default function HomePage() {
  return <HomeScreen variant="compressed" />;
}
