import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { EventListView } from "../../_components/EventListView";
import { listMetadata, listStructuredData } from "../../_components/topicData";
import { loadHubContext } from "../../series/_components/hubData";

import {
  IndexAnswers,
  IndexFacts,
  IndexLinks,
} from "@/components/patterns/IndexPage";
import { answersJsonLd, buildVenuePage } from "@/events/hubPages";
import { topicLink } from "@/events/topicPages";
import { EVENT_TOPICS } from "@/events/topics";
import { findVenue } from "@/events/venuePages";
import { counted } from "@/lib/counted";
import { serializeJsonLd } from "@/lib/jsonLd";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";

// Venues come and go with the data; a slug nobody lists is a 404.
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
  const venue = findVenue(slug, context.events, context.today);
  return venue
    ? buildVenuePage(
        venue,
        context.events,
        context.today,
        context.past,
        context.hostSlug,
      )
    : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await loadPage((await params).slug);
  if (!page) {
    return {
      title: "Venue not found",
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

export default async function EventVenuePage({ params }: Props) {
  const page = await loadPage((await params).slug);
  if (!page) {
    notFound();
  }
  const { venue } = page;
  const count = venue.upcoming.length;
  const list = listStructuredData({
    path: page.path,
    name: page.heading,
    description: page.description,
    crumbs: [
      { name: "Buffalo events", path: "/events" },
      { name: venue.name, path: page.path },
    ],
    rows: page.rows,
  });
  const url = `${SITE_URL}${page.path}`;
  const structuredData = {
    ...list,
    "@graph": [
      ...list["@graph"],
      ...(page.answers.length > 0 ? [answersJsonLd(page.answers, url)] : []),
    ],
  };
  const facts: (readonly [string, ReactNode])[] = [
    ...(venue.address ? ([["Address", venue.address]] as const) : []),
    ["Upcoming", `${counted(count, "event")}`],
  ];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <EventListView
        title={page.heading}
        summary={`${counted(count, "upcoming event")} at ${venue.name}, from the hosts’ own calendars, by week.`}
        aside={<IndexFacts title="The venue" facts={facts} />}
        more={
          <>
            <IndexAnswers title="Quick answers" answers={page.answers} />
            <IndexLinks
              title="Recurring here"
              links={page.series.map((series) => ({
                href: series.path,
                label: series.name,
                count: series.count,
              }))}
            />
          </>
        }
        groups={page.groups}
        emptyText="No upcoming events are listed here right now."
        topics={EVENT_TOPICS.map(topicLink)}
        hosts={page.hosts}
        hostsHeading={`Who hosts events at ${venue.name}`}
      />
    </>
  );
}
