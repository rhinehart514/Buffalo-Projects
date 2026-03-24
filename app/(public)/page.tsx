import type { Metadata } from "next";

import { COHORT_START_LABEL } from "@/constants/cohort";
import { HomeScreen } from "./home/HomeScreen";

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description:
        "Build something real. Get seen for it. A 5-week builder program with a proof page that shows what you shipped.",
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo.png`,
      },
      description:
        "An open builder community. Five weeks, a group of builders, and a proof page that proves what you shipped.",
    },
  ],
};

export const metadata: Metadata = {
  title: "Buffalo Projects — Build Something Real",
  description:
    `Five weeks building something real. A proof page that shows what you shipped. Free, starts ${COHORT_START_LABEL}.`,
  openGraph: {
    title: "Buffalo Projects — Build Something Real",
    description:
      `Five weeks building something real. A proof page that shows what you shipped. Free, starts ${COHORT_START_LABEL}.`,
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Build Something Real",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Build Something Real",
    description:
      `Five weeks building something real. A proof page that shows what you shipped. Free, starts ${COHORT_START_LABEL}.`,
    images: [`${SITE_URL}/og.png`],
  },
  alternates: {
    canonical: SITE_URL,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function LandingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeScreen />
    </>
  );
}
