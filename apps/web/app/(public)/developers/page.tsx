import type { Metadata } from "next";

import { DevelopersScreen } from "./screen";

import { SITE_SHARE_IMAGE } from "@/lib/shareImage";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const TITLE = "Buffalo jobs and events API and MCP for developers";
const DESCRIPTION =
  "Free Buffalo and Western New York jobs and events data: a JSON API, MCP servers for Claude and ChatGPT, and open CSV files. No key needed.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | ${SITE_NAME}` },
  description: DESCRIPTION,
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/developers`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    images: [SITE_SHARE_IMAGE.url],
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/developers`,
  },
};

export default function DevelopersPage() {
  return <DevelopersScreen />;
}
