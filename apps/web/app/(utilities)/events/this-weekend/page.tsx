import type { Metadata } from "next";

import { EventListView } from "../_components/EventListView";
import {
  hostSlugLookup,
  listMetadata,
  listStructuredData,
} from "../_components/topicData";
import { HubAnswers, HubLinks } from "../series/_components/HubDetails";

import { holidayBrowseLinks } from "@/events/holidayPages";
import { answersJsonLd, buildWeekendPage } from "@/events/hubPages";
import { readEventContext, type EventReadContext } from "@/events/readContext";
import { topicLink } from "@/events/topicPages";
import { EVENT_TOPICS } from "@/events/topics";
import { serializeJsonLd } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { formatBuffaloDate } from "@/time/buffaloDate";

export const revalidate = 3600;

const PATH = "/events/this-weekend";

function loadPage(context: EventReadContext) {
  return buildWeekendPage(
    context.events,
    context.today,
    context.snapshot.generatedAt,
    hostSlugLookup(),
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const page = loadPage(await readEventContext());
  return listMetadata({
    title: page.title,
    description: page.description,
    path: PATH,
    indexable: page.indexable,
  });
}

export default async function ThisWeekendPage() {
  const context = await readEventContext();
  const page = loadPage(context);
  const list = listStructuredData({
    path: PATH,
    name: page.heading,
    description: page.description,
    crumbs: [
      { name: "Buffalo events", path: "/events" },
      { name: "This weekend", path: PATH },
    ],
    rows: page.rows,
  });
  const structuredData = {
    ...list,
    "@graph": [
      ...list["@graph"],
      ...(page.answers.length > 0
        ? [answersJsonLd(page.answers, `${SITE_URL}${PATH}`)]
        : []),
    ],
  };
  const day = (date: string) =>
    formatBuffaloDate(date, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: undefined,
    });
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <EventListView
        title={page.heading}
        intro={
          <>
            <p>
              {page.count > 0
                ? `${page.count} public event${page.count === 1 ? "" : "s"} in Buffalo and Western New York from ${day(page.range.from)} to ${day(page.range.sunday)}, by day.`
                : `Nothing is on the public calendar from ${day(page.range.from)} to ${day(page.range.sunday)} yet.`}{" "}
              Updated{" "}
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
              label="Also"
              links={[
                { href: "/tonight", label: "Tonight" },
                { href: "/events/this-week", label: "This week" },
                ...holidayBrowseLinks(context.events, context.today),
              ]}
            />
            <HubAnswers answers={page.answers} />
          </>
        }
        crumbs={[
          { label: "Buffalo Projects", href: "/" },
          { label: "Events", href: "/events" },
          { label: "This weekend" },
        ]}
        groups={page.groups}
        emptyText="No public events are listed for this weekend yet. The topic pages list what is coming up."
        topics={EVENT_TOPICS.map(topicLink)}
        showRowTopics
        calendar={{
          httpsUrl: "/events/calendar.ics",
          webcalUrl: "webcal://buffaloprojects.com/events/calendar.ics",
        }}
      />
    </>
  );
}
