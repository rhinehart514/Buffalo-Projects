import type { Metadata } from "next";

import { EventListView } from "../_components/EventListView";
import { hostSlugLookup, listMetadata } from "../_components/topicData";

import { holidayStructuredData } from "./_components/holidayData";

import { IndexAnswers, IndexLinks } from "@/components/patterns/IndexPage";
import { buildHolidayHubPage } from "@/events/holidayPages";
import { HOLIDAYS_PATH } from "@/events/holidays";
import { readEventContext } from "@/events/readContext";
import { topicLink } from "@/events/topicPages";
import { EVENT_TOPICS } from "@/events/topics";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { serializeJsonLd } from "@/lib/jsonLd";
import { formatBuffaloDate } from "@/time/buffaloDate";

export const revalidate = 3600;

async function loadPage() {
  const [jobs, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return buildHolidayHubPage(
    context.events,
    context.today,
    context.snapshot.generatedAt,
    hostSlugLookup(jobs, context),
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadPage();
  return listMetadata({
    title: page.title,
    description: page.description,
    path: HOLIDAYS_PATH,
    indexable: page.indexable,
  });
}

export default async function HolidayEventsPage() {
  const page = await loadPage();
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
        summary={
          <>
            {page.intro} Updated{" "}
            <time dateTime={page.updatedAt}>
              {formatBuffaloDate(page.updatedAt, {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </time>
            .
          </>
        }
        chips={{
          label: "Holidays",
          current: HOLIDAYS_PATH,
          links: [
            { href: HOLIDAYS_PATH, label: "All holidays", count: page.count },
            ...guides.map((theme) => ({
              href: theme.path,
              label: theme.label,
              count: theme.count,
            })),
          ],
        }}
        more={
          <>
            <IndexAnswers title="Quick answers" answers={page.answers} />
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
            <IndexLinks
              title="Everything on in Buffalo"
              links={[
                { href: "/events", label: "This week" },
                { href: "/events?when=weekend", label: "This weekend" },
              ]}
            />
          </>
        }
        groups={page.groups}
        emptyText="No holiday-season events are listed yet."
        topics={EVENT_TOPICS.map(topicLink)}
      />
    </>
  );
}
