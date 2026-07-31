import type { Metadata } from "next";

import { HomeScreen } from "./_components/HomeScreen";

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";
const TITLE = "Buffalo Projects Open Cohorts";
const DESCRIPTION =
  "Free, in-person sessions in Buffalo for people learning and building with AI. Beginners welcome. Interest intake is open; dates are not set yet.";

const FAQ = [
  {
    q: "What are Buffalo Projects Open Cohorts?",
    a: "Free, in-person working sessions where people learn and build with AI together. Participants bring a real question or project and work through the trial and error as a group.",
  },
  {
    q: "When is the first Open Cohort?",
    a: "Dates are not set yet. Interest intake is open, and Buffalo Projects will email interested people when there is a concrete first session to share.",
  },
  {
    q: "Do I need AI experience?",
    a: "No. Beginners are welcome. The sessions are for learning through hands-on work, not pitching or proving expertise.",
  },
  {
    q: "What format is planned?",
    a: "The current plan is a free, in-person room for 12 participants at 469 Franklin Makerspace, from 5 to 8 PM, eventually meeting twice monthly.",
  },
] as const;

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
      areaServed: {
        "@type": "City",
        name: "Buffalo",
        addressRegion: "NY",
        addressCountry: "US",
      },
      sameAs: ["https://x.com/buffaloprojects"],
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: FAQ.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
  ],
};

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: TITLE,
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [`${SITE_URL}/og.png`],
  },
  alternates: { canonical: SITE_URL },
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
