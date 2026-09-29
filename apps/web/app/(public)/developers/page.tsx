import type { Metadata } from "next";

import { DevelopersScreen } from "./screen";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Connect Claude, ChatGPT, Cursor, or VS Code to Buffalo Projects, use public Jobs data, and find open-source, CLI, and MCP references.";

export const metadata: Metadata = {
  title: "Developers",
  description: DESCRIPTION,
  openGraph: {
    title: "Developers",
    description: DESCRIPTION,
    url: `${SITE_URL}/developers`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Developers",
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/developers`,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function DevelopersPage() {
  return <DevelopersScreen />;
}
