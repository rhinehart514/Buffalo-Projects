import type { Metadata } from "next";

import { ComingSoon } from "./_components/ComingSoon";
import { HomeScreen } from "./_components/HomeScreen";

export const revalidate = 300;

const COMING_SOON_MODE = process.env["COMING_SOON_MODE"] === "true";

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Your shipped work, built to be found. For hires, grants, mentors, accelerators, and whoever comes looking next.";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DESCRIPTION,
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
      description: DESCRIPTION,
    },
  ],
};

const COMING_SOON_METADATA: Metadata = {
  title: "Buffalo Projects — coming soon",
  description: "jacob is workin — comin soon 5/27",
  alternates: { canonical: SITE_URL },
  robots: { index: false, follow: false },
};

const DEFAULT_METADATA: Metadata = {
  title: "Buffalo Projects — Show your work.",
  description: DESCRIPTION,
  openGraph: {
    title: "Buffalo Projects — Show your work.",
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Show your work.",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Show your work.",
    description: DESCRIPTION,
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

export const metadata: Metadata = COMING_SOON_MODE
  ? COMING_SOON_METADATA
  : DEFAULT_METADATA;

export default function LandingPage() {
  if (COMING_SOON_MODE) {
    return <ComingSoon />;
  }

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
