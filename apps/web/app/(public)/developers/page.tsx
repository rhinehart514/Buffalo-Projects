import type { Metadata } from "next";

import { DevelopersScreen } from "./screen";

import { SITE_SHARE_IMAGE } from "@/lib/shareImage";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Public Jobs data, open-source software, and CLI and MCP references for Buffalo Projects.";

export const metadata: Metadata = {
  title: "Developers",
  description: DESCRIPTION,
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: "Developers",
    description: DESCRIPTION,
    url: `${SITE_URL}/developers`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    images: [SITE_SHARE_IMAGE.url],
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
