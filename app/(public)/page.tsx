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
        "5-week builder program. Weekly sessions, daily office hours, Mentor Days. Cohort 1 starts March 22, 2026.",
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
        "Builder collaboration program in Buffalo, NY. Two tracks: Builder and Operator.",
    },
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#program`,
      name: "Buffalo Projects",
      url: SITE_URL,
      description:
        "5-week builder program. Two tracks: Builder (ship a product, get early users) and Operator (build workflow skills, land real work). Weekly sessions, daily office hours, Mentor Days.",
      areaServed: {
        "@type": "City",
        name: "Buffalo",
        addressRegion: "NY",
      },
    },
  ],
};

export const metadata: Metadata = {
  title: "Buffalo Projects — Build Alongside People Who Are Doing It Too",
  description:
    "5-week builder program. Weekly sessions, daily office hours, Mentor Days. Two tracks: Builder and Operator. Cohort 1 starts March 22, 2026.",
  openGraph: {
    title: "Buffalo Projects — Build Alongside People Who Are Doing It Too",
    description:
      "Two tracks: Builder and Operator. 5 weeks. Weekly sessions, daily office hours, Mentor Days. Cohort 1 starts March 22, 2026.",
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Builder collaboration program in Buffalo, NY",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Build Alongside People Who Are Doing It Too",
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
