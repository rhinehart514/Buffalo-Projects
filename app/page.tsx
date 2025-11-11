import type { Metadata } from "next";

import { HomeScreen } from "./(public)/home/HomeScreen";

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

// JSON-LD structured data for rich search results
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description:
        "Build in public workspace for Buffalo entrepreneurs. Free tools to develop your business model, document pivots, and connect with mentors.",
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${SITE_URL}/projects?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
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
      sameAs: [
        // Add social media URLs when available
        // "https://twitter.com/BuffaloProjects",
        // "https://github.com/buffaloProjects",
      ],
      description:
        "The entrepreneurial nerve center for Buffalo builders. Free workspace tools, mentor connections, and a community shipping in public.",
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: "Buffalo Projects — Build in Public, Together",
      isPartOf: {
        "@id": `${SITE_URL}/#website`,
      },
      about: {
        "@id": `${SITE_URL}/#organization`,
      },
      description:
        "See what Buffalo is building, add your project in seconds, and join a community shipping in public.",
    },
  ],
};

export const metadata: Metadata = {
  title: "Buffalo Projects — Build in Public, Together",
  description:
    "See what Buffalo is building, add your project in seconds, and join a community shipping in public.",
  openGraph: {
    title: "Buffalo Projects — Build in Public, Together",
    description:
      "Document your project, discover other builders, and publish in under two minutes.",
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Build in Public, Together",
    description:
      "See what Buffalo is building, add your project in seconds, and join the community.",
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
