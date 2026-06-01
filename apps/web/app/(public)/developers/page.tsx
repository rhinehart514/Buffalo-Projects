import type { Metadata } from "next";

import { DevelopersScreen } from "./screen";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Full CLI command reference, MCP tools and prompts, resources, and JSON profiles for wiring Buffalo Projects into Claude, Cursor, CI, and your own tooling — so your work is always fresh and visible when Buffalo ships the next public push.";

export const metadata: Metadata = {
  title: "Developers — Buffalo Projects",
  description: DESCRIPTION,
  openGraph: {
    title: "Developers — Buffalo Projects",
    description: DESCRIPTION,
    url: `${SITE_URL}/developers`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Developers — Buffalo Projects",
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/developers`,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function DevelopersPage() {
  return <DevelopersScreen />;
}
