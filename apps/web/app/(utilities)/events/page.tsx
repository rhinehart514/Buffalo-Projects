import type { Metadata } from "next";

import { EventWeek } from "./_components/EventWeek";
import styles from "./_components/EventWeek.module.css";
import { newEventsOf } from "./_components/newEventsOf";
import { hostSlugLookup } from "./_components/topicData";

import { Link } from "@/components/common/Link";
import { holidayBrowseLinks } from "@/events/holidayPages";
import { eventPlaceBrowseLinks, weekendAnswers } from "@/events/hubPages";
import { readEventContext, type EventReadContext } from "@/events/readContext";
import { summarizeTopics } from "@/events/topicPages";
import { buildEventWeek } from "@/events/week";
import { WEEKEND_PATH } from "@/events/weekendPicks";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  EVENTS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import {
  eventsQuestions,
  mapFaqPage,
  type MapQuestion,
} from "@/map/mapQuestions";
import {
  type BuffaloNowProjection,
  buffaloNowProjection,
} from "@/queries/buffaloNow";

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

/**
 * The stamp's source line: the hosts of the upcoming events, the same set the
 * questions below count, so the page never names two different numbers.
 */
function organizersLine(
  events: readonly { readonly host?: string | null }[],
): string {
  const hosts = new Set(events.map((event) => event.host)).size;
  return hosts === 1
    ? "1 organizer’s own page"
    : `${hosts.toLocaleString("en-US")} organizers’ own pages`;
}

/** Holidays first, then each topic, then the busiest venues and series. */
function eventBrowseLinks({ events, today }: EventReadContext) {
  return [
    ...holidayBrowseLinks(events, today),
    ...summarizeTopics(events, today)
      .filter((topic) => topic.count > 0)
      .map((topic) => ({ href: topic.path, label: topic.heading })),
    ...eventPlaceBrowseLinks(events, today),
  ];
}

/**
 * The week (picked 2026-12-09). Events on the map are at /map?layers=event.
 * `?when=today` and `?when=weekend` narrow it in place; /tonight redirects
 * there and /events/this-week here. /weekend is the short list picked from it.
 */
export default async function EventsPage() {
  const [jobs, eventContext] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const projection = buffaloNowProjection(jobs, eventContext);
  // The weekend's answers came over from /events/this-weekend.
  const questions = [
    ...eventsQuestions(projection),
    ...weekendAnswers(eventContext.events, eventContext.today),
  ];
  const week = buildEventWeek(
    eventContext.events,
    eventContext.today,
    hostSlugLookup(jobs, eventContext),
  );
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            itemListJsonLd(questions, projection, eventContext),
          ),
        }}
      />
      <EventWeek
        week={week}
        calendarPath="/events/calendar.ics"
        mapPath="/map?layers=event"
        newCount={newEventsOf(eventContext).length}
        stamp={{
          from: organizersLine(projection.data.events),
          checkedAt: eventContext.snapshot.generatedAt,
          ask: true,
        }}
      />
      <section aria-labelledby="events-browse" className={styles["questions"]}>
        <h2 id="events-browse">Browse Buffalo events</h2>
        <ul className={styles["browse"]}>
          <li>
            <Link href={WEEKEND_PATH}>This weekend, the short list</Link>
          </li>
          {eventBrowseLinks(eventContext).map((link) => (
            <li key={link.href}>
              <Link href={link.href}>{link.label}</Link>
            </li>
          ))}
        </ul>
        <p>
          <Link href="/events/host">Hosting something? Put it on the week</Link>
        </p>
        <h2 id="events-questions">Questions</h2>
        <dl>
          {questions.map((entry) => (
            <div key={entry.question}>
              <dt>{entry.question}</dt>
              <dd>{entry.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
