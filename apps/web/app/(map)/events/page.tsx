import type { Metadata } from "next";

import { getPublicMapFieldProjectionWithPublishedSpaces } from "@/composition/publicMap";
import { EVENTS_SOURCE_GENERATED_AT } from "@/data/buffalo-events";
import { getPublicEvents } from "@/events/publicIndex";
import { summarizeTopics } from "@/events/topicPages";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { PublicMapPage } from "@/map/PublicMapPage";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { todayIso } from "@/time/buffaloDate";

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Buffalo Events, Meetups & Networking | Buffalo Projects";
const DESCRIPTION =
  "Find upcoming Buffalo and Western New York events, including startup meetups, networking, talks, and workshops. Check dates and register with the organizer.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/events`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    images: [SITE_SHARE_IMAGE.url],
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: { canonical: `${SITE_URL}/events` },
  robots: { index: true, follow: true },
};

function itemListJsonLd() {
  const eventsProjection = getBuffaloNowProjection();
  const itemList = {
    "@type": "ItemList",
    "@id": `${SITE_URL}/events#list`,
    url: `${SITE_URL}/events`,
    name: TITLE,
    description: DESCRIPTION,
    numberOfItems: eventsProjection.data.events.length,
    itemListElement: eventsProjection.data.events
      .slice(0, 50)
      .map((event, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: event.name,
        url: `${SITE_URL}${event.detailPath}`,
      })),
  };
  /** The live index behind this page, for Google Dataset Search. */
  const dataset = {
    "@type": "Dataset",
    "@id": `${SITE_URL}/events#dataset`,
    name: "Buffalo and Western New York startup and builder events",
    description:
      "Independently hosted events for founders, makers, and builders in Buffalo and Western New York, collected from organizer calendars and pages. Every record names its host, date, venue, and the organizer page to register at.",
    url: `${SITE_URL}/events`,
    keywords: ["Buffalo events", "startup events", "Western New York events"],
    isAccessibleForFree: true,
    spatialCoverage: WESTERN_NEW_YORK,
    dateModified: EVENTS_SOURCE_GENERATED_AT,
    creator: BUFFALO_PROJECTS_ORGANIZATION,
    measurementTechnique: `${SITE_URL}/methodology/jobs-and-events`,
    distribution: {
      "@type": "DataDownload",
      encodingFormat: "text/calendar",
      contentUrl: `${SITE_URL}/events/calendar.ics`,
    },
  };
  return { "@context": "https://schema.org", "@graph": [itemList, dataset] };
}

/** This week first, then each topic that has upcoming events. */
function eventBrowseLinks() {
  return [
    { href: "/events/this-week", label: "This week in Buffalo" },
    ...summarizeTopics(getPublicEvents(), todayIso())
      .filter((topic) => topic.count > 0)
      .map((topic) => ({ href: topic.path, label: topic.heading })),
  ];
}

export default async function EventsMapPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(itemListJsonLd()),
        }}
      />
      <PublicMapPage
        field={await getPublicMapFieldProjectionWithPublishedSpaces()}
        browseLabel="Browse Buffalo events by topic"
        browseLinks={eventBrowseLinks()}
      />
    </>
  );
}
