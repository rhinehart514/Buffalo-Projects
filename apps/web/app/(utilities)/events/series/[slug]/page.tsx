import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import type { ReactNode } from "react";

import { EventListView } from "../../_components/EventListView";
import { listMetadata, listStructuredData } from "../../_components/topicData";
import { loadHubContext } from "../_components/hubData";

import { Link } from "@/components/common/Link";
import {
  IndexAnswers,
  IndexFacts,
  IndexLinks,
} from "@/components/patterns/IndexPage";
import { answersJsonLd, buildSeriesPage } from "@/events/hubPages";
import { resolveEndedSeriesRedirect } from "@/events/pastEventRedirect";
import { findSeries } from "@/events/series";
import { topicLink } from "@/events/topicPages";
import { EVENT_TOPICS, eventTopicsFor } from "@/events/topics";
import { counted } from "@/lib/counted";
import { serializeJsonLd } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { formatBuffaloDate } from "@/time/buffaloDate";

// Series appear and end with the data. An ended series moves to the page
// that outlives it; a slug nobody ever listed is a 404.
export const dynamicParams = true;
export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string }>;
}

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Prebuilding every one made App Hosting deploys spend ten minutes rendering
 * pages most visitors never open. Unknown params still 404 through notFound().
 */
export function generateStaticParams(): Array<{ slug: string }> {
  return [];
}

async function loadPage(slug: string) {
  const context = await loadHubContext();
  const series = findSeries(slug, context.events, context.today);
  if (!series) {
    return null;
  }
  const page = buildSeriesPage(
    series,
    context.events,
    context.today,
    context.past,
    context.hostSlug,
    context.firstSeenAt,
  );
  return page.summary.listed ? page : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await loadPage((await params).slug);
  if (!page) {
    return {
      title: "Event series not found",
      robots: { index: false, follow: false },
    };
  }
  return listMetadata({
    title: page.title,
    description: page.description,
    path: page.path,
    indexable: page.summary.indexable,
  });
}

export default async function EventSeriesPage({ params }: Props) {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) {
    const { past } = await loadHubContext();
    const target = resolveEndedSeriesRedirect(slug, past);
    if (target) {
      permanentRedirect(target);
    }
    notFound();
  }
  const { series, summary } = page;
  const topics = eventTopicsFor(series.members[0]!).map(topicLink);
  const list = listStructuredData({
    path: page.path,
    name: page.heading,
    description: page.description,
    crumbs: [
      { name: "Buffalo events", path: "/events" },
      { name: page.heading, path: page.path },
    ],
    rows: page.rows,
  });
  const url = `${SITE_URL}${page.path}`;
  const structuredData = {
    ...list,
    "@graph": [
      ...list["@graph"],
      ...page.events,
      ...(page.answers.length > 0 ? [answersJsonLd(page.answers, url)] : []),
    ],
  };
  const facts: (readonly [string, ReactNode])[] = [
    [
      "Host",
      page.hostPath ? (
        <Link href={page.hostPath}>{page.hostName}</Link>
      ) : (
        page.hostName
      ),
    ],
  ];
  if (page.places.length > 0) {
    facts.push([
      page.places.length === 1 ? "Where" : "Places",
      <span key="places">
        {page.places.map((place, index) => (
          <span key={place.name}>
            {index > 0 ? "; " : ""}
            {place.path ? (
              <Link href={place.path}>{place.name}</Link>
            ) : (
              place.name
            )}
            {place.address ? `, ${place.address}` : ""}
          </span>
        ))}
      </span>,
    ]);
  }
  if (page.nextDate) {
    facts.push([
      "Next date",
      formatBuffaloDate(page.nextDate, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
    ]);
  }
  facts.push([
    "Dates listed",
    `${summary.upcomingCount} upcoming${
      summary.pastCount > 0 ? `, ${summary.pastCount} already past` : ""
    }`,
  ]);
  if (page.record) {
    facts.push(["Past dates", page.record]);
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <EventListView
        title={page.heading}
        summary={`${counted(summary.upcomingCount, "upcoming date")} · a recurring program hosted by ${page.hostName}.`}
        aside={
          <>
            {page.about ? <p>{page.about}.</p> : null}
            <IndexFacts title="The series" facts={facts} />
          </>
        }
        more={
          <>
            <IndexAnswers title="Quick answers" answers={page.answers} />
            <IndexLinks
              title="More like this"
              links={[
                ...topics.map((topic) => ({
                  href: topic.path,
                  label: topic.heading,
                })),
                { href: "/events?when=weekend", label: "This weekend" },
              ]}
            />
          </>
        }
        groups={page.groups}
        emptyText="No upcoming dates are listed right now."
        topics={EVENT_TOPICS.map(topicLink)}
      />
    </>
  );
}
