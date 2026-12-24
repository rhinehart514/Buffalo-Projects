import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventListView } from "../../_components/EventListView";
import {
  hostSlugLookup,
  listMetadata,
  listStructuredData,
} from "../../_components/topicData";

import { WatchWithAI } from "@/components/common/WatchWithAI";
import { IndexAnswers, IndexLinks } from "@/components/patterns/IndexPage";
import { agentWatchHosts, eventTopicWatch } from "@/composition/agentWatch";
import { collectPastEventEntries } from "@/events/history";
import { seasonalEvents } from "@/events/holidayPages";
import { HOLIDAYS_PATH } from "@/events/holidays";
import { answersJsonLd } from "@/events/hubPages";
import { readEventContext } from "@/events/readContext";
import { buildTopicPage, topicLink } from "@/events/topicPages";
import {
  EVENT_TOPICS,
  EVENT_TOPIC_SLUGS,
  eventTopicPath,
  findEventTopic,
} from "@/events/topics";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { serializeJsonLd } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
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
  const [jobs, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const { events, records, firstSeen } = context;
  const today = todayIso();
  return {
    page: buildTopicPage(
      topic,
      events,
      today,
      hostSlugLookup(jobs, context),
      collectPastEventEntries(today, records, firstSeen),
    ),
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
  const list = listStructuredData({
    path,
    name: heading,
    description: page.description,
    crumbs: [
      { name: "Buffalo events", path: "/events" },
      { name: topic.heading, path },
    ],
    rows: page.rows,
  });
  const structuredData = {
    ...list,
    "@graph": [
      ...list["@graph"],
      ...(page.answers.length > 0
        ? [answersJsonLd(page.answers, `${PUBLIC_SITE_URL}${path}`)]
        : []),
    ],
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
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
            <IndexAnswers
              title={`${topic.heading} in Buffalo: common questions`}
              answers={page.answers}
            />
            <IndexLinks
              title="Everything on in Buffalo"
              links={[
                { href: "/events", label: "This week" },
                { href: "/events?when=weekend", label: "This weekend" },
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
        watch={
          <WatchWithAI
            hosts={agentWatchHosts(eventTopicWatch(topic.slug, topic.heading))}
          />
        }
        hosts={page.hosts}
      />
    </>
  );
}
