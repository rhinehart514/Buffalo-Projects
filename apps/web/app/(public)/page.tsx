import type { Metadata } from "next";

import { HomeScreen } from "./_components/HomeScreen";

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Buffalo Projects is a weekly room of 4–6 Buffalo builders who share work, unblock each other, and keep shipping. The record is what they leave with.";

// Profiles the brand owns. Each verified entry helps AI answer engines resolve
// "Buffalo Projects" to a trusted entity (the sameAs lever, ~+34% citation lift).
// Add the LinkedIn company page, GitHub org, and Crunchbase here once verified —
// only real URLs, never guesses (a wrong sameAs points AI at the wrong entity).
const SAME_AS = ["https://x.com/buffaloprojects"];

// Real ICP questions, answer-first bodies. Powers the FAQPage schema below so
// answer engines can lift a direct answer about Buffalo Projects.
const FAQ = [
  {
    q: "What is Buffalo Projects?",
    a: "Buffalo Projects is a weekly room of 4–6 Buffalo builders. Members bring current work and blockers, help each other move forward, and leave with a record of what they shipped.",
  },
  {
    q: "Do I need GitHub to use Buffalo Projects?",
    a: "No. The application accepts a link, document, screenshot, or plain description. GitHub is one optional source, never an entry requirement.",
  },
  {
    q: "Who is Buffalo Projects for?",
    a: "The first cohort is for recent grads and early-career builders in Buffalo and Western New York who want help turning active work into a weekly shipping rhythm. Software, hardware, design, research, civic work, and operations all count.",
  },
];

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
      sameAs: SAME_AS,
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
  title: "Buffalo Projects — Building in Buffalo, together.",
  description: DESCRIPTION,
  openGraph: {
    title: "Buffalo Projects — Building in Buffalo, together.",
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    images: [
      {
        url: `${SITE_URL}/og.png`,
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Building in Buffalo, together.",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Building in Buffalo, together.",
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
