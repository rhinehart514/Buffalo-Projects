import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventListView } from "../../_components/EventListView";
import { hostSlugLookup, listMetadata } from "../../_components/topicData";
import { holidayStructuredData } from "../_components/holidayData";

import { IndexAnswers, IndexLinks } from "@/components/patterns/IndexPage";
import { buildHolidayThemePage } from "@/events/holidayPages";
import {
  HOLIDAYS_PATH,
  HOLIDAY_THEMES,
  HOLIDAY_THEME_SLUGS,
  findHolidayTheme,
} from "@/events/holidays";
import { readEventContext } from "@/events/readContext";
import { topicLink } from "@/events/topicPages";
import { EVENT_TOPICS } from "@/events/topics";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { serializeJsonLd } from "@/lib/jsonLd";
import { formatBuffaloDate } from "@/time/buffaloDate";

export const dynamicParams = false;
export const revalidate = 3600;

interface Props {
  params: Promise<{ theme: string }>;
}

export function generateStaticParams() {
  return HOLIDAY_THEME_SLUGS.map((theme) => ({ theme }));
}

async function loadPage(slug: string) {
  const theme = findHolidayTheme(slug);
  if (!theme) {
    return null;
  }
  const [jobs, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  return buildHolidayThemePage(
    theme,
    context.events,
    context.today,
    context.snapshot.generatedAt,
    hostSlugLookup(jobs, context),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await loadPage((await params).theme);
  if (!page) {
    return {
      title: "Holiday not found",
      robots: { index: false, follow: false },
    };
  }
  return listMetadata({
    title: page.title,
    description: page.description,
    path: page.path,
    indexable: page.indexable,
    ownImage: true,
  });
}

export default async function HolidayThemePage({ params }: Props) {
  const page = await loadPage((await params).theme);
  if (!page) {
    notFound();
  }
  const { theme } = page;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            holidayStructuredData({
              path: page.path,
              name: page.heading,
              description: page.description,
              crumbs: [
                { name: "Buffalo events", path: "/events" },
                { name: "Holiday events", path: HOLIDAYS_PATH },
                { name: theme.heading, path: page.path },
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
        share={{ path: page.path, title: page.heading }}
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
        crumbs={[
          { label: "Events", href: "/events" },
          { label: "Holidays", href: HOLIDAYS_PATH },
        ]}
        chips={{
          label: "Holidays",
          current: page.path,
          links: [
            { href: HOLIDAYS_PATH, label: "All holidays" },
            ...[
              { ...theme, path: page.path, count: page.count },
              ...page.siblings,
            ]
              .sort(
                (a, b) =>
                  HOLIDAY_THEMES.findIndex((one) => one.slug === a.slug) -
                  HOLIDAY_THEMES.findIndex((one) => one.slug === b.slug),
              )
              .map((link) => ({
                href: link.path,
                label: link.label,
                count: link.count,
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
          </>
        }
        calendar={{
          httpsUrl: `/events/calendar.ics?holiday=${theme.slug}`,
          webcalUrl: `webcal://buffaloprojects.com/events/calendar.ics?holiday=${theme.slug}`,
        }}
        groups={page.groups}
        emptyText={`No ${theme.pluralNoun ?? `${theme.noun}s`} are listed yet.`}
        topics={EVENT_TOPICS.map(topicLink)}
      />
    </>
  );
}
