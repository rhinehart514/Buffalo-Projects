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
        "Buffalo Projects — Free 10-week builder accelerator in Buffalo, NY. Build with AI. Ship something real. Present at Demo Day.",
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
        "A free, AI-native builder accelerator producing the next generation of founders, operators, and builders in Buffalo, NY.",
    },
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#program`,
      name: "Buffalo Projects Accelerator",
      url: SITE_URL,
      description:
        "10-week builder accelerator. Three tracks: Pre-Builder, Active Founder, Operator. Culminates in Demo Day with investors and the Buffalo startup ecosystem.",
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
  title: "Buffalo Projects — Free 10-Week Builder Accelerator | Spring 2026",
  description:
    "The job market broke its promise. Proof you can build is the new credential. Buffalo Projects is a free, AI-native accelerator in Buffalo, NY. Apply by March 15.",
  openGraph: {
    title: "Buffalo Projects — Free Builder Accelerator | Spring 2026",
    description:
      "10 weeks. Build with AI. Ship something real. Present at Demo Day. Free. Apply by March 15.",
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
    title: "Buffalo Projects — Free Builder Accelerator | Spring 2026",
    description:
      "The job market broke its promise. Proof you can build is the new credential. Apply by March 15.",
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
