import type { Metadata } from "next";

import { HomeScreen } from "./_components/HomeScreen";
import {
  buildProductRecordCard,
  PRODUCT_RECORD_HANDLE,
  type ProductPush,
} from "./_components/productRecord";

import { getBuilderByHandle } from "@/services/domainService";
import { getWorkEntries } from "@/services/workEntryService";

export const revalidate = 300;

// The landing's proof block reads Buffalo Projects' own builder record — the
// product's public pushes are milestone-grade work entries on
// /b/buffalo-projects (storage convergence: a milestone is a public work entry
// carrying a narrative). Public record only (getBuilderByHandle applies
// privacy), public narrative entries with an evidence link only, and any
// failure degrades to an empty strip, never an error or filler.
async function getProductPushes(): Promise<ProductPush[]> {
  try {
    const builder = await getBuilderByHandle(PRODUCT_RECORD_HANDLE);
    if (!builder) {
      return [];
    }
    const entries = await getWorkEntries(builder.uid, { publicOnly: true });
    return entries
      .filter(
        (e) =>
          Boolean(e.narrative) &&
          (e.narrative?.shipped.trim().length ?? 0) > 0 &&
          Boolean(e.evidenceLinks?.[0]),
      )
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
      .slice(0, 5)
      .map((e) => ({
        title: e.narrative!.shipped.trim(),
        href: e.evidenceLinks![0]!,
        shippedAtIso: e.occurredAt.toISOString(),
      }));
  } catch {
    return [];
  }
}

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "Buffalo Projects helps builders in Buffalo and Western New York learn and build together — matched cohorts of 4–6, a weekly speaker who's done it, your work seen, and a line into the city's real opportunities. Free, not-for-profit; the record you leave with is the proof.";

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
    a: "Buffalo Projects is a not-for-profit that helps builders in Buffalo, NY learn new skills and actually build — together. You join a matched cohort of 4–6 builders, paired on what you're stuck on and what you want to learn next, with a weekly speaker who's done it, your work seen by the room, and a line into the city's real opportunities. You leave with a record of what you built — the proof. It works for any kind of builder: software, hardware, design, civic, research, or operations.",
  },
  {
    q: "Do I need GitHub to use Buffalo Projects?",
    a: "No. On day one you can paste a repo, a live URL, a document, a resume, a screenshot, or a plain description of something you shipped. If you connect GitHub, your commits and releases auto-aggregate as milestones — but GitHub is one input, never the entry requirement.",
  },
  {
    q: "How is Buffalo Projects different from LinkedIn?",
    a: "LinkedIn shows claims — titles and self-described experience. Buffalo Projects shows the shipped work itself: repos, demos, docs, and commits, how they changed over time, with on-the-record vouches from people who saw the work.",
  },
  {
    q: "Is Buffalo Projects a portfolio site or a resume?",
    a: "Neither — it sits upstream of both. A resume makes claims and a portfolio is a snapshot you maintain by hand. Buffalo Projects is a record that writes itself from your terminal, GitHub, and AI tools, shows how the work changed over time, and carries vouches from people who watched it happen. It's the receipts your resume links to.",
  },
  {
    q: "What if I don't have much to show yet?",
    a: "Start with one project and one source link. The record grows every time you log work — that's the point. It captures momentum as you build, instead of requiring a finished portfolio up front.",
  },
  {
    q: "Who is Buffalo Projects for?",
    a: "Builders in Buffalo and Western New York who want to learn and build with people instead of alone — especially recent grads, who feel the isolation hardest. That includes code, hardware, design, research, civic work, and operations, at any stage. The cohort is the offer; the record is what you leave with.",
  },
  {
    q: "Can AI tools and agents read my Buffalo Projects profile?",
    a: "Yes. Your record has a machine-readable JSON profile, and the buffalo-projects-mcp package lets your AI co-pilot read and write your shipped work into your record with your builder token.",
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

export default async function LandingPage() {
  const pushes = await getProductPushes();
  // The hero renders the product's own record as the REAL featured RecordCard —
  // real public pushes when they exist, the honest shipped baseline until then.
  const recordCard = buildProductRecordCard(pushes);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeScreen recordCard={recordCard} />
    </>
  );
}
