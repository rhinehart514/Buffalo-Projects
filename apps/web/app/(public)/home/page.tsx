import type { Metadata } from "next";

import { HomeScreen } from "./HomeScreen";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";

export const metadata: Metadata = {
  title: "Buffalo Projects",
  description:
    "Buffalo Projects is an open-source project accelerator for students turning projects, progress, evidence, and outcomes into dense pages people can inspect and share.",
  alternates: { canonical: `${SITE_URL}/home` },
};

export default function HomePage() {
  return <HomeScreen variant="compressed" />;
}
