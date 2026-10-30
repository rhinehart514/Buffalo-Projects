import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { EventListView } from "../../_components/EventListView";
import {
  SITE_URL,
  listMetadata,
  listStructuredData,
} from "../../_components/topicData";
import { loadHubContext } from "../../series/_components/hubData";
import {
  HubAnswers,
  HubFacts,
  HubLinks,
} from "../../series/_components/HubDetails";

import { answersJsonLd, buildVenuePage } from "@/events/hubPages";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { topicLink } from "@/events/topicPages";
import { EVENT_TOPICS } from "@/events/topics";
import {
  findVenue,
  isIndexableVenue,
  listEventVenues,
} from "@/events/venuePages";
import { serializeJsonLd } from "@/lib/jsonLd";

// Venues come and go with the data; a slug nobody lists is a 404.
export const dynamicParams = true;
export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  const { events, today } = loadHubContext();
  return listEventVenues(events, today)
    .filter(isIndexableVenue)
    .map((venue) => ({ slug: venue.slug }));
}

function loadPage(slug: string) {
  const context = loadHubContext();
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
  await syncLiveEvents();
  const page = loadPage((await params).slug);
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
  await syncLiveEvents();
  const page = loadPage((await params).slug);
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
    ["Upcoming", `${count} event${count === 1 ? "" : "s"}`],
  ];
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
              Public events at {venue.name}, from the hosts’ own calendars,
              grouped by week. Each links to its listing and the host’s page.
            </p>
            <HubFacts facts={facts} />
            <HubLinks
              label="Recurring here"
              links={page.series.map((series) => ({
                href: series.path,
                label: `${series.name} · ${series.count}`,
              }))}
            />
            <HubAnswers answers={page.answers} />
          </>
        }
        crumbs={[
          { label: "Buffalo Projects", href: "/" },
          { label: "Events", href: "/events" },
          { label: venue.name },
        ]}
        groups={page.groups}
        emptyText="No upcoming events are listed here right now."
        topics={EVENT_TOPICS.map(topicLink)}
        showRowTopics
        hosts={page.hosts}
        hostsHeading={`Who hosts events at ${venue.name}`}
      />
    </>
  );
}
