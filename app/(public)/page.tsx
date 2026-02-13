import type { Metadata } from "next";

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
        "A free, open, AI-native builder program. Two tracks: Builder and Operator. Cohort 1 starts March 22, 2026.",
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
        "A free, open, AI-native builder program in Buffalo, NY. Two tracks: Builder and Operator.",
    },
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#program`,
      name: "Buffalo Projects",
      url: SITE_URL,
      description:
        "10-week AI-native builder program. Two tracks: Builder (ship a product, get 100 users) and Operator (learn AI skills, build a portfolio). Free and open.",
      areaServed: {
        "@type": "City",
        name: "Buffalo",
        addressRegion: "NY",
      },
      isAccessibleForFree: true,
    },
  ],
};

export const metadata: Metadata = {
  title: "Buffalo Projects — A Free, Open, AI-Native Builder Program",
  description:
    "A free, open, AI-native builder program. Two tracks: Builder and Operator. Cohort 1 starts March 22, 2026.",
  openGraph: {
    title: "Buffalo Projects — A Free, Open, AI-Native Builder Program",
    description:
      "Two tracks: Builder and Operator. 10 weeks. Free. Cohort 1 starts March 22, 2026.",
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Free AI-native builder program in Buffalo, NY",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — A Free, Open, AI-Native Builder Program",
    description:
      "Two tracks: Builder and Operator. Cohort 1 starts March 22, 2026.",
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
