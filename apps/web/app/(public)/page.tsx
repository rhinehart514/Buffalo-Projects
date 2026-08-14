import type { Metadata } from "next";

import { HomeScreen } from "./_components/HomeScreen";

import { IN_PERSON_COHORT } from "@/constants/inPersonCohort";

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";
const TITLE = "Buffalo Projects Open Cohorts";
const DESCRIPTION =
  "Register interest in a planned free, in-person working room for people moving real projects forward at 469 Franklin Makerspace. Beginners and unfinished ideas are welcome.";

const FAQ = [
  {
    q: "What is Buffalo Projects?",
    a: "Buffalo Projects Open Cohorts is gathering interest for a planned free, in-person room where Buffalo people move real projects forward together.",
  },
  {
    q: "Is a Buffalo Projects cohort active now?",
    a: "We’re planning the first dates now. Register interest and we’ll email you when the schedule is ready.",
  },
  {
    q: "What format is planned?",
    a: `A free, in-person group of 12 at ${IN_PERSON_COHORT.place}, meeting twice monthly from ${IN_PERSON_COHORT.time}.`,
  },
  {
    q: "What kind of project can I bring?",
    a: "Software, hardware, AI, automation, research, and practical local projects all belong. Beginners and unfinished ideas are welcome.",
  },
  {
    q: "Is there a fee or sales pitch?",
    a: "No. The planned room is free, with no pitches and no paid funnel.",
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
