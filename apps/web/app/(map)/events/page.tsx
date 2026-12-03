import type { Metadata } from "next";

import { loadPublishedMapContext } from "@/composition/publicMap";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { holidayBrowseLinks } from "@/events/holidayPages";
import { eventPlaceBrowseLinks } from "@/events/hubPages";
import { readEventContext, type EventReadContext } from "@/events/readContext";
import { summarizeTopics } from "@/events/topicPages";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  EVENTS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import {
  eventsQuestions,
  mapFaqPage,
  type MapQuestion,
} from "@/map/mapQuestions";
import { PublicMapPage } from "@/map/PublicMapPage";
import type { BuffaloNowProjection } from "@/queries/buffaloNow";

export const revalidate = 3600;

const TITLE = "Buffalo Events: Things to Do in Buffalo & WNY";
const DESCRIPTION =
  "Upcoming Buffalo and WNY events: concerts, theater, museum and library programs, family events, tech meetups and startup nights, each linked to its organizer.";

export const metadata: Metadata = publicPageMetadata({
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
});

function itemListJsonLd(
  questions: readonly MapQuestion[],
  eventsProjection: BuffaloNowProjection,
  eventContext: EventReadContext,
) {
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
    name: "Buffalo and Western New York public events",
    description:
      "Public events in Buffalo and Western New York, from concerts and museum programs to library classes and startup meetups, collected from organizer calendars and pages. Every record names its host, date, venue, and the organizer page to register at.",
    url: `${SITE_URL}/events`,
    keywords: [
      "Buffalo events",
      "things to do in Buffalo",
      "Western New York events",
      "startup events",
    ],
    isAccessibleForFree: true,
    spatialCoverage: WESTERN_NEW_YORK,
    dateModified: eventContext.snapshot.generatedAt,
    creator: BUFFALO_PROJECTS_ORGANIZATION,
    license: EVENTS_DATA_LICENSE_URL,
    measurementTechnique: `${SITE_URL}/methodology/jobs-and-events`,
    distribution: {
      "@type": "DataDownload",
      encodingFormat: "text/calendar",
      contentUrl: `${SITE_URL}/events/calendar.ics`,
    },
  };
  return {
    "@context": "https://schema.org",
    "@graph": [itemList, dataset, mapFaqPage(questions, `${SITE_URL}/events`)],
  };
}

/** This week first, then each topic, then the busiest venues and series; hosting last. */
function eventBrowseLinks({ events, today }: EventReadContext) {
  return [
    { href: "/events/this-week", label: "This week in Buffalo" },
    { href: "/events/this-weekend", label: "This weekend in Buffalo" },
    ...holidayBrowseLinks(events, today),
    ...summarizeTopics(events, today)
      .filter((topic) => topic.count > 0)
      .map((topic) => ({ href: topic.path, label: topic.heading })),
    ...eventPlaceBrowseLinks(events, today),
    { href: "/events/host", label: "Host an event here" },
  ];
}

export default async function EventsMapPage() {
  const eventContext = await readEventContext();
  const context = await loadPublishedMapContext(
    eventContext.today,
    undefined,
    undefined,
    eventContext,
  );
  const questions = eventsQuestions(context.sourceProjection);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            itemListJsonLd(questions, context.sourceProjection, eventContext),
          ),
        }}
      />
      <PublicMapPage
        builders={publicProfilesOpen()}
        field={context.field()}
        browseLabel="Browse Buffalo events by topic, venue and series"
        browseLinks={eventBrowseLinks(eventContext)}
        questions={questions}
      />
    </>
  );
}
