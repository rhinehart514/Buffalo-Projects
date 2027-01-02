import type { Metadata } from "next";

import { holidayBrowseLinks } from "@/events/holidayPages";
import { readEventContext } from "@/events/readContext";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { homeQuestions, mapFaqPage } from "@/map/mapQuestions";
import { PublicMapPage } from "@/map/PublicMapPage";
import {
  jobFacetHeading,
  listIndexableJobFacetPages,
} from "@/queries/jobFacets";
import { loadPublishedMapContext } from "@/search/publicMapRead";
import { MAP_PATH } from "@/search/view";

export const revalidate = 3600;
const TITLE = "Map of Buffalo Jobs & Events | Buffalo Projects";
const DESCRIPTION =
  "Every job, event and organization on the Buffalo Projects map of Buffalo and Western New York, each linked to its source. Search it, no account needed.";
const PAGE_URL = `${SITE_URL}${MAP_PATH}`;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: PAGE_URL,
    siteName: "Buffalo Projects",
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
  alternates: { canonical: PAGE_URL },
  robots: { index: true, follow: true },
});

export default async function PublicMapPageRoute() {
  const [eventContext, context] = await Promise.all([
    readEventContext(),
    loadPublishedMapContext(),
  ]);
  const questions = homeQuestions(context.sourceProjection);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: TITLE,
        description: DESCRIPTION,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#organization` },
        inLanguage: "en-US",
        dateModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
      },
      mapFaqPage(questions, PAGE_URL),
    ],
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PublicMapPage
        field={context.field()}
        questions={questions}
        browseLabel="Browse Buffalo jobs and events"
        browseLinks={[
          { href: "/jobs", label: "All Buffalo and WNY jobs" },
          { href: "/events", label: "All Buffalo and WNY events" },
          { href: "/events?when=weekend", label: "This weekend in Buffalo" },
          ...holidayBrowseLinks(eventContext.events, eventContext.today),
          { href: "/jobs?show=full-time", label: "Full-time jobs" },
          { href: "/jobs?show=part-time", label: "Part-time jobs" },
          { href: "/jobs?show=remote", label: "Remote and hybrid jobs" },
          ...listIndexableJobFacetPages(context.sourceProjection).map(
            (page) => ({ href: page.path, label: jobFacetHeading(page) }),
          ),
        ]}
      />
    </>
  );
}
