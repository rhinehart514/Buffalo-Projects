import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EventListView } from "../../_components/EventListView";
import {
  hostSlugLookup,
  listMetadata,
  listStructuredData,
} from "../../_components/topicData";
import { HubLinks } from "../../series/_components/HubDetails";

import { seasonalEvents } from "@/events/holidayPages";
import { HOLIDAYS_PATH } from "@/events/holidays";
import { getPublicEvents } from "@/events/publicIndex";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { buildTopicPage, topicLink } from "@/events/topicPages";
import {
  EVENT_TOPICS,
  EVENT_TOPIC_SLUGS,
  eventTopicPath,
  findEventTopic,
} from "@/events/topics";
import { serializeJsonLd } from "@/lib/jsonLd";
import { todayIso } from "@/time/buffaloDate";

export const dynamicParams = false;
export const revalidate = 3600;

interface Props {
  params: Promise<{ topic: string }>;
}

export function generateStaticParams() {
  return EVENT_TOPIC_SLUGS.map((topic) => ({ topic }));
}

function loadPage(slug: string) {
  const topic = findEventTopic(slug);
  return topic
    ? buildTopicPage(topic, getPublicEvents(), todayIso(), hostSlugLookup())
    : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await syncLiveEvents();
  const page = loadPage((await params).topic);
  if (!page) {
    return {
      title: "Event topic not found",
      robots: { index: false, follow: false },
    };
  }
  return listMetadata({
    title: page.title,
    description: page.description,
    path: eventTopicPath(page.topic.slug),
    indexable: page.indexable,
  });
}

export default async function EventTopicPage({ params }: Props) {
  await syncLiveEvents();
  const page = loadPage((await params).topic);
  if (!page) {
    notFound();
  }
  const { topic } = page;
  const path = eventTopicPath(topic.slug);
  const heading = topic.searchTitle;
  const calendarPath = `/events/calendar.ics?topic=${topic.slug}`;
  const holidays = seasonalEvents(getPublicEvents(), todayIso()).some(
    (section) => section.rows.length > 0,
  );
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            listStructuredData({
              path,
              name: heading,
              description: page.description,
              crumbs: [
                { name: "Buffalo events", path: "/events" },
                { name: topic.heading, path },
              ],
              rows: page.rows,
            }),
          ),
        }}
      />
      <EventListView
        title={heading}
        intro={
          <>
            <p>
              {topic.summary}{" "}
              {page.count > 0
                ? `${page.count} upcoming in Buffalo and Western New York, grouped by week.`
                : "Nothing is scheduled right now; this page fills in as hosts publish new dates."}{" "}
              See everything on in Buffalo{" "}
              <Link href="/events/this-week">this week</Link> or{" "}
              <Link href="/events/this-weekend">this weekend</Link>.
            </p>
            <HubLinks
              label="Season"
              links={
                holidays
                  ? [
                      {
                        href: HOLIDAYS_PATH,
                        label: "Holiday events in Buffalo",
                      },
                    ]
                  : []
              }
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
          </>
        }
        crumbs={[
          { label: "Buffalo Projects", href: "/" },
          { label: "Events", href: "/events" },
          { label: topic.heading },
        ]}
        groups={page.groups}
        emptyText="No upcoming events in this topic right now."
        topics={EVENT_TOPICS.map(topicLink)}
        currentTopic={topic.slug}
        calendar={{
          httpsUrl: calendarPath,
          webcalUrl: `webcal://buffaloprojects.com${calendarPath}`,
        }}
        hosts={page.hosts}
      />
    </>
  );
}
