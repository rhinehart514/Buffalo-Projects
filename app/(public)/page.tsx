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
        "Open source recognition infrastructure for builders. A project page that builds itself as you work.",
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
        "Open source recognition infrastructure for builders. A project page that builds itself as you work.",
    },
  ],
};

export const metadata: Metadata = {
  title: "Buffalo Projects — You Built Something. Nobody Saw It.",
  description:
    "A project page that builds itself as you work. Open source recognition infrastructure for builders.",
  openGraph: {
    title: "Buffalo Projects — You Built Something. Nobody Saw It.",
    description:
      "A project page that builds itself as you work. Open source recognition infrastructure for builders.",
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — You Built Something. Nobody Saw It.",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — You Built Something. Nobody Saw It.",
    description:
      "Open source recognition infrastructure for builders. A project page that builds itself as you work.",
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
