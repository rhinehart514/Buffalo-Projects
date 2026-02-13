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
        "Everyone can build now. Nobody knows how to distribute. Buffalo Projects is a free 10-week accelerator that teaches distribution.",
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
        "A free, distribution-focused builder accelerator in Buffalo, NY. Two tracks: Pre-Builder and Active Founder.",
    },
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#program`,
      name: "Buffalo Projects Accelerator",
      url: SITE_URL,
      description:
        "10-week builder accelerator. Two tracks: Pre-Builder and Active Founder. Problem → Build → Distribute → Demo Day.",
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
  title:
    "Buffalo Projects — Everyone Can Build. Nobody Knows How to Distribute.",
  description:
    "Free 10-week accelerator in Buffalo, NY. We teach distribution — the skill nobody else teaches. Two tracks: Pre-Builder and Active Founder. Apply by March 15.",
  openGraph: {
    title: "Buffalo Projects — Build Is Solved. Distribution Is the Gap.",
    description:
      "Free 10-week accelerator. Problem → Build → Distribute → Demo Day. Apply by March 15.",
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Free 10-week builder accelerator in Buffalo, NY",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Build Is Solved. Distribution Is the Gap.",
    description:
      "Free 10-week accelerator. We teach distribution. Apply by March 15.",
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
      {/* JSON-LD structured data for SEO */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeScreen />
    </>
  );
}
