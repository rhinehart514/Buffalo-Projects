import type { Metadata } from "next";

import { loadPublishedMapContext } from "@/composition/publicMap";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { holidayBrowseLinks } from "@/events/holidayPages";
import { readEventContext } from "@/events/readContext";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { serializeJsonLd } from "@/lib/jsonLd";
import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import {
  SITE_DISAMBIGUATION,
  SITE_FOUNDING_YEAR,
  SITE_CONTACT_EMAIL,
  SITE_SAME_AS,
  SITE_STATEMENT,
  SITE_SUMMARY,
} from "@/lib/siteIdentity";
import { homeQuestions, mapFaqPage } from "@/map/mapQuestions";
import { PublicMapPage } from "@/map/PublicMapPage";
import {
  jobFacetHeading,
  listIndexableJobFacetPages,
} from "@/queries/jobFacets";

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
      // The map reads ?q= on load, so a search box in results lands here.
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${SITE_URL}/?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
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
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: SITE_CONTACT_EMAIL,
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

export const metadata: Metadata = publicPageMetadata({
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
});

export default async function PublicMapLandingPage() {
  await ensureOrganizationRecord();
  const eventContext = await readEventContext();
  const context = await loadPublishedMapContext(
    eventContext.today,
    undefined,
    undefined,
    eventContext,
  );
  const questions = homeQuestions(context.sourceProjection);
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
        builders={publicProfilesOpen()}
        field={context.field()}
        questions={questions}
        browseLabel="Browse Buffalo jobs and events"
        browseLinks={[
          { href: "/jobs", label: "All Buffalo and WNY jobs" },
          { href: "/events", label: "All Buffalo and WNY events" },
          { href: "/events/this-weekend", label: "This weekend in Buffalo" },
          ...holidayBrowseLinks(eventContext.events, eventContext.today),
          ...listIndexableJobFacetPages(context.sourceProjection)
            .filter(
              (page) =>
                page.town === null ||
                ["amherst", "getzville"].includes(page.town.slug),
            )
            .map((page) => ({ href: page.path, label: jobFacetHeading(page) })),
        ]}
      />
    </>
  );
}
