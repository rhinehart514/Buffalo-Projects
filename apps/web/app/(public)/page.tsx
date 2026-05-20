import type { Metadata } from "next";

import { HomeScreen } from "./_components/HomeScreen";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Buffalo Projects helps students turn repos, demos, screenshots, metrics, milestones, and vouches into dense proof pages they can inspect, send, and improve.";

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

export const metadata: Metadata = {
  title: "Buffalo Projects - Turn what you ship into proof people can inspect",
  description: DESCRIPTION,
  openGraph: {
    title:
      "Buffalo Projects - Turn what you ship into proof people can inspect",
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects - Turn what you ship into proof people can inspect",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title:
      "Buffalo Projects - Turn what you ship into proof people can inspect",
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
