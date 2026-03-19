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
        "An open builder community where opportunities find you. Log what you ship, build your proof page, and connect with people who care.",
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
        "Open builder community in Buffalo, NY. Solo builders, cohort programs, and an opportunity ecosystem for anyone building something real.",
    },
  ],
};

export const metadata: Metadata = {
  title: "Buffalo Projects — An Open Builder Community",
  description:
    "An open builder community where opportunities find you. Log what you ship, build your proof page, and connect with mentors, employers, and fellow builders.",
  openGraph: {
    title: "Buffalo Projects — An Open Builder Community",
    description:
      "Log what you ship. Build your proof page. Connect with people who care about what you're building.",
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — An open builder community",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — An Open Builder Community",
    description:
      "Log what you ship. Build your proof page. Connect with people who care.",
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
