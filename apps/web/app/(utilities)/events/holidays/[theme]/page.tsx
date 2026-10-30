import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EventListView } from "../../_components/EventListView";
import { hostSlugLookup, listMetadata } from "../../_components/topicData";
import { HubAnswers, HubLinks } from "../../series/_components/HubDetails";
import { holidayStructuredData } from "../_components/holidayData";

import { buildHolidayThemePage } from "@/events/holidayPages";
import {
  HOLIDAYS_PATH,
  HOLIDAY_THEME_SLUGS,
  findHolidayTheme,
} from "@/events/holidays";
import { currentEventRecords } from "@/events/liveRecords";
import { getPublicEvents } from "@/events/publicIndex";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { topicLink } from "@/events/topicPages";
import { EVENT_TOPICS } from "@/events/topics";
import { serializeJsonLd } from "@/lib/jsonLd";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export const dynamicParams = false;
export const revalidate = 3600;

interface Props {
  params: Promise<{ theme: string }>;
}

export function generateStaticParams() {
  return HOLIDAY_THEME_SLUGS.map((theme) => ({ theme }));
}

function loadPage(slug: string) {
  const theme = findHolidayTheme(slug);
  return theme
    ? buildHolidayThemePage(
        theme,
        getPublicEvents(),
        todayIso(),
        currentEventRecords().generatedAt,
        hostSlugLookup(),
      )
    : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await syncLiveEvents();
  const page = loadPage((await params).theme);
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
  });
}

export default async function HolidayThemePage({ params }: Props) {
  await syncLiveEvents();
  const page = loadPage((await params).theme);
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
        intro={
          <>
            <p>
              {theme.summary}{" "}
              {page.count > 0
                ? `${page.count} upcoming in Buffalo and Western New York, by day.`
                : "Nothing is listed yet; this page fills in as hosts publish their dates."}{" "}
              Updated{" "}
              <time dateTime={page.updatedAt}>
                {formatBuffaloDate(page.updatedAt, {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </time>
              . All seasonal listings are on{" "}
              <Link href={HOLIDAYS_PATH}>
                Holiday events in Buffalo {page.year}
              </Link>
              .
            </p>
            <HubLinks
              label="Other holidays"
              links={page.siblings.map((sibling) => ({
                href: sibling.path,
                label: sibling.label,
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
          </>
        }
        crumbs={[
          { label: "Buffalo Projects", href: "/" },
          { label: "Events", href: "/events" },
          { label: "Holidays", href: HOLIDAYS_PATH },
          { label: theme.label },
        ]}
        groups={page.groups}
        emptyText={`No ${theme.noun}s are listed yet.`}
        topics={EVENT_TOPICS.map(topicLink)}
      />
    </>
  );
}
