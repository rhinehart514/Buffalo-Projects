import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventListView } from "../../_components/EventListView";
import {
  hostSlugLookup,
  listMetadata,
  listStructuredData,
} from "../../_components/topicData";

import { IndexLinks } from "@/components/patterns/IndexPage";
import { seasonalEvents } from "@/events/holidayPages";
import { HOLIDAYS_PATH } from "@/events/holidays";
import { readEventContext } from "@/events/readContext";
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

async function loadPage(slug: string) {
  const topic = findEventTopic(slug);
  if (!topic) {
    return null;
  }
  const { events } = await readEventContext();
  return {
    page: buildTopicPage(topic, events, todayIso(), hostSlugLookup()),
    events,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = (await loadPage((await params).topic))?.page;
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
  const loaded = await loadPage((await params).topic);
  if (!loaded) {
    notFound();
  }
  const { page, events } = loaded;
  const { topic } = page;
  const path = eventTopicPath(topic.slug);
  const heading = topic.searchTitle;
  const calendarPath = `/events/calendar.ics?topic=${topic.slug}`;
  const holidays = seasonalEvents(events, todayIso()).some(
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
        summary={
          page.count > 0
            ? `${page.count} upcoming in Buffalo and Western New York, grouped by week.`
            : "Nothing is scheduled right now; this page fills in as hosts publish new dates."
        }
        aside={<p>{topic.summary}</p>}
        more={
          <>
            <IndexLinks
              title="Everything on in Buffalo"
              links={[
                { href: "/events/this-week", label: "This week" },
                { href: "/events/this-weekend", label: "This weekend" },
              ]}
            />
            <IndexLinks
              title="Season"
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
            <IndexLinks
              title="Recurring"
              links={page.series.map((series) => ({
                href: series.path,
                label: series.name,
              }))}
            />
            <IndexLinks
              title="Venues"
              links={page.venues.map((venue) => ({
                href: venue.path,
                label: venue.name,
              }))}
            />
          </>
        }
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
