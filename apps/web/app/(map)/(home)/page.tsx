import type { Metadata } from "next";

import { HomeDoor } from "./HomeDoor";
import { HomeFront } from "./HomeFront";
import { buildHomeOpen } from "./homeOpen";
import { HOME_ROWS } from "./limits";

import { openKernel } from "@/capabilities/all";
import { readEventContext } from "@/events/readContext";
import { buildEventWeek } from "@/events/week";
import { listOpenFunding } from "@/funding/catalog";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import {
  SITE_CONTACT_EMAIL,
  SITE_DISAMBIGUATION,
  SITE_FOUNDING_YEAR,
  SITE_SAME_AS,
  SITE_STATEMENT,
  SITE_SUMMARY,
} from "@/lib/siteIdentity";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { buffaloNowProjection } from "@/queries/buffaloNow";
import { selectNewThisWeek } from "@/queries/newThisWeek";
import { MAP_PATH } from "@/search/view";
import { findPlacesToSell } from "@/selling/capability";

/** The week is counted from today, so the page is rebuilt each hour. */
export const revalidate = 3600;

const SITE_NAME = "Buffalo Projects";
const TITLE =
  "Buffalo Projects · Build it in Buffalo: jobs, events and funding";
const DESCRIPTION =
  "Start a project and add the jobs, events and funding it needs. Everything open in Buffalo and Western New York, checked daily and linked to its source.";

const noHostPages = () => null;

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

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_SUMMARY,
      inLanguage: "en-US",
      // The map searches jobs, events and organizations at once and reads
      // ?q= on load; `/?q=` from before the move lands there too.
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${SITE_URL}${MAP_PATH}?q={search_term_string}`,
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

/**
 * Home: one question, then what is open in Buffalo and WNY now, from the
 * reads the site already makes. New jobs come from the first-seen ledger,
 * events from the seven days /events shows, deadlines from the programs
 * /funding lists and places from the answer /places-to-sell gives. All of it
 * is in the page the server sends; the working screens load when wanted.
 */
export default async function HomePage() {
  const [jobs, eventContext, places] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
    openKernel().call(findPlacesToSell, { limit: HOME_ROWS }),
  ]);
  const { today } = eventContext;
  const projection = buffaloNowProjection(jobs, eventContext);
  const open = buildHomeOpen({
    week: buildEventWeek(eventContext.events, today, noHostPages),
    jobs: projection.data.jobs,
    newJobs: selectNewThisWeek(projection).jobs,
    programs: listOpenFunding(today),
    places: places.output,
  });
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <HomeDoor>
        <HomeFront open={open} />
      </HomeDoor>
    </>
  );
}
