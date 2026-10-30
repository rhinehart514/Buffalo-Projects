import type { Metadata } from "next";
import Link from "next/link";

import { EventListView } from "../_components/EventListView";
import { hostSlugLookup, listMetadata } from "../_components/topicData";
import { HubAnswers, HubLinks } from "../series/_components/HubDetails";

import { holidayStructuredData } from "./_components/holidayData";

import { buildHolidayHubPage } from "@/events/holidayPages";
import { HOLIDAYS_PATH } from "@/events/holidays";
import { currentEventRecords } from "@/events/liveRecords";
import { getPublicEvents } from "@/events/publicIndex";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { topicLink } from "@/events/topicPages";
import { EVENT_TOPICS } from "@/events/topics";
import { serializeJsonLd } from "@/lib/jsonLd";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export const revalidate = 3600;

function loadPage() {
  return buildHolidayHubPage(
    getPublicEvents(),
    todayIso(),
    currentEventRecords().generatedAt,
    hostSlugLookup(),
  );
}

export async function generateMetadata(): Promise<Metadata> {
  await syncLiveEvents();
  const page = loadPage();
  return listMetadata({
    title: page.title,
    description: page.description,
    path: HOLIDAYS_PATH,
    indexable: page.indexable,
  });
}

export default async function HolidayEventsPage() {
  await syncLiveEvents();
  const page = loadPage();
  const guides = page.themes.filter((theme) => theme.indexable);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            holidayStructuredData({
              path: HOLIDAYS_PATH,
              name: page.heading,
              description: page.description,
              crumbs: [
                { name: "Buffalo events", path: "/events" },
                { name: "Holiday events", path: HOLIDAYS_PATH },
              ],
              rows: page.rows,
              events: page.events,
              answers: page.answers,
            }),
          ),
        }}
      />
      <EventListView
        title={page.heading}
        intro={
          <>
            <p>
              {page.count > 0
                ? `${page.count} upcoming holiday-season event${page.count === 1 ? "" : "s"} in Buffalo and Western New York, from the hosts’ own calendars, grouped by holiday.`
                : "Holiday-season events in Buffalo and Western New York, from the hosts’ own calendars. Nothing is listed yet; this page fills in as hosts publish November and December dates."}{" "}
              Most calendars publish 60 to 90 days ahead, so December fills in
              through November. Updated{" "}
              <time dateTime={page.updatedAt}>
                {formatBuffaloDate(page.updatedAt, {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </time>
              .
            </p>
            <HubLinks
              label="By holiday"
              links={guides.map((theme) => ({
                href: theme.path,
                label: `${theme.label} · ${theme.count}`,
              }))}
            />
            <HubLinks
              label="Recurring"
              links={page.series.map((series) => ({
                href: series.path,
                label: series.name,
              }))}
            />
            <HubLinks
              label="Venues"
              links={page.venues.map((venue) => ({
                href: venue.path,
                label: venue.name,
              }))}
            />
            <HubAnswers answers={page.answers} />
            <p>
              See everything on in Buffalo{" "}
              <Link href="/events/this-week">this week</Link> or{" "}
              <Link href="/events/this-weekend">this weekend</Link>.
            </p>
          </>
        }
        crumbs={[
          { label: "Buffalo Projects", href: "/" },
          { label: "Events", href: "/events" },
          { label: "Holiday events" },
        ]}
        groups={page.groups}
        emptyText="No holiday-season events are listed yet."
        topics={EVENT_TOPICS.map(topicLink)}
      />
    </>
  );
}
