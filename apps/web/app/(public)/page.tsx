import type { Metadata } from "next";

import { HomeScreen } from "./_components/HomeScreen";

import { IN_PERSON_COHORT } from "@/constants/inPersonCohort";

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";
const TITLE = "Buffalo Projects";
const DESCRIPTION =
  "Buffalo Projects helps Buffalo builders find each other and do real work together. Cohort planning is open with in-person and virtual options.";

const FAQ = [
  {
    q: "What is Buffalo Projects?",
    a: "Buffalo Projects makes local work visible and creates ways for builders to meet, learn, and build together.",
  },
  {
    q: "Are Buffalo Projects cohorts meeting in person?",
    a: `Yes. The next sessions are planned at ${IN_PERSON_COHORT.place}.`,
  },
  {
    q: "When will the next cohorts begin?",
    a: "Dates are not set yet. We’ll shape the schedule around the people who want to take part, then email the details.",
  },
  {
    q: "Do I need a finished project?",
    a: "No. Bring a bottleneck, decision, project, or problem you want help moving forward.",
  },
  {
    q: "What format is planned?",
    a: `${IN_PERSON_COHORT.cost} small-group sessions at ${IN_PERSON_COHORT.place}. Dates and times will be shaped around the group. Virtual participation will remain available.`,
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
  title: { absolute: TITLE },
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
