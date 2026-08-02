import type { Metadata } from "next";

import { HomeScreen } from "./_components/HomeScreen";

import { IN_PERSON_COHORT } from "@/constants/inPersonCohort";

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";
const TITLE = "Buffalo Projects";
const DESCRIPTION =
  "Buffalo Projects is preparing a free in-person first room at " +
  IN_PERSON_COHORT.place +
  " for " +
  IN_PERSON_COHORT.capacity.toLowerCase() +
  " learning and building with AI. Register interest for updates.";

const FAQ = [
  {
    q: "What is Buffalo Projects?",
    a: "Buffalo Projects is preparing a free in-person first room where people in Buffalo can learn and build with AI together.",
  },
  {
    q: "When will the first room meet?",
    a: `The intended schedule is ${IN_PERSON_COHORT.schedule.toLowerCase()}. Dates are not announced yet.`,
  },
  {
    q: "Do I need a finished project?",
    a: "No. Beginners are welcome. Bring a question, bottleneck, decision, project, or problem you want to move forward.",
  },
  {
    q: "What is planned for the first room?",
    a: `${IN_PERSON_COHORT.cost} ${IN_PERSON_COHORT.format.toLowerCase()} at ${IN_PERSON_COHORT.place} for ${IN_PERSON_COHORT.capacity.toLowerCase()}, focused on ${IN_PERSON_COHORT.focus}. There are no pitches and no paid funnel.`,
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
