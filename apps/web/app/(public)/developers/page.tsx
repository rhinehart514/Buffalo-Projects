import type { Metadata } from "next";

import { publicPage } from "./publicPage";
import { DevelopersScreen } from "./screen";

import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

export const revalidate = 300;

const SITE_URL = PUBLIC_SITE_URL;
const SITE_NAME = "Buffalo Projects";

const TITLE = "Buffalo Jobs and Events API and MCP";
const DESCRIPTION =
  "Free Buffalo and Western New York jobs and events data: a JSON API, one MCP server for Claude and ChatGPT, and open CSV files. The API and files need no key.";

export const metadata: Metadata = publicPageMetadata({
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
  path: publicPage.path,
});

export default function DevelopersPage() {
  return <DevelopersScreen />;
}
