import type { Metadata } from "next";

import { getPublicMapFieldProjectionWithPublishedSpaces } from "@/composition/publicMap";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { serializeJsonLd } from "@/lib/jsonLd";
import {
  SITE_DISAMBIGUATION,
  SITE_FOUNDING_YEAR,
  SITE_SAME_AS,
  SITE_STATEMENT,
  SITE_SUMMARY,
} from "@/lib/siteIdentity";
import { homeQuestions, mapFaqPage } from "@/map/mapQuestions";
import { PublicMapPage } from "@/map/PublicMapPage";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const SITE_URL = "https://buffaloprojects.com";
export const revalidate = 3600;
const SITE_NAME = "Buffalo Projects";
const TITLE = "Buffalo Projects | Free Map of Buffalo Jobs & Events";
const DESCRIPTION = SITE_SUMMARY;

const baseJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DESCRIPTION,
      inLanguage: "en-US",
    },
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/brand/buffalo-projects-rocket.svg`,
      },
      description: SITE_STATEMENT,
      disambiguatingDescription: SITE_DISAMBIGUATION,
      foundingDate: SITE_FOUNDING_YEAR,
      foundingLocation: { "@type": "City", name: "Buffalo, New York" },
      founder: {
        "@type": "Person",
        name: "Jacob Rhinehart",
      },
      sameAs: SITE_SAME_AS,
      areaServed: {
        "@type": "City",
        name: "Buffalo",
        addressRegion: "NY",
        addressCountry: "US",
      },
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: TITLE,
      description: DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
      dateModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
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
        url: `${SITE_URL}/og-image.png`,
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
    images: [`${SITE_URL}/og-image.png`],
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

export default async function PublicMapLandingPage() {
  const questions = homeQuestions(getBuffaloNowProjection());
  const jsonLd = {
    ...baseJsonLd,
    "@graph": [...baseJsonLd["@graph"], mapFaqPage(questions, SITE_URL)],
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PublicMapPage
        field={await getPublicMapFieldProjectionWithPublishedSpaces()}
        questions={questions}
      />
    </>
  );
}
