import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import type { ReactNode } from "react";

import {
  EventFacts,
  EventRecord,
  SourceSays,
} from "../../[eventId]/EventRecord";
import { ProgramDates } from "../../_components/EventGrid";
import { listMetadata, listStructuredData } from "../../_components/topicData";
import { loadHubContext } from "../_components/hubData";

import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import { SendLink } from "@/components/common/SendLink";
import { DetailSection } from "@/components/patterns/Detail";
import { RecordActions } from "@/components/patterns/RecordActions";
import styles from "@/components/public/PublicDetail.module.css";
import { ButtonLink } from "@/components/ui/Button";
import {
  admissionWord,
  eventDayLabel,
  eventStartLabel,
} from "@/events/eventLabels";
import { buildSeriesPage, type PlaceLink } from "@/events/hubPages";
import { resolveEndedSeriesRedirect } from "@/events/pastEventRedirect";
import { findSeries } from "@/events/series";
import { eventOrganizerUrl, topicLink } from "@/events/topicPages";
import { eventTopicsFor } from "@/events/topics";
import { venuePhoto } from "@/events/venuePhoto";
import { displayHost } from "@/lib/displayHost";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { eventPath } from "@/lib/pagePaths";
import { todayIso } from "@/time/buffaloDate";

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
  const next = page?.next;
  if (!page || !next) {
    const { past } = await loadHubContext();
    const target = resolveEndedSeriesRedirect(slug, past);
    if (target) {
      permanentRedirect(target);
    }
    notFound();
  }
  const { summary, places } = page;
  const { event, date } = next;
  const today = todayIso();
  const topics = eventTopicsFor(event).map(topicLink);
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
  const starts = eventStartLabel(event.dateOrCadence, date);
  const cost = admissionWord(page.admission ?? undefined);
  const organizerUrl = eventOrganizerUrl(event);
  const nextDay = eventDayLabel(date, today);
  const facts: (readonly [string, ReactNode])[] = [];
  if (places.length > 0) {
    facts.push([
      places.length === 1 ? "Venue" : "Places",
      <Places key="places" places={places} />,
    ]);
  }
  if (page.record) {
    facts.push(["Past dates", page.record]);
  }
  return (
    <EventRecord
      structuredData={[
        { ...list, "@graph": [...list["@graph"], ...page.events] },
      ]}
      eyebrow="Independently hosted event"
      title={page.heading}
      subtitle={`Hosted by ${page.hostName}`}
      summary={page.about ? `${page.about}.` : null}
      host={page.hostName}
      photo={places.length === 1 ? venuePhoto(event) : null}
      figures={[
        { label: "Next date", value: nextDay },
        ...(starts ? [{ label: "Starts", value: starts }] : []),
        ...(cost ? [{ label: "Cost", value: cost }] : []),
      ]}
      aside={
        <div className={styles["aside"]}>
          <RecordActions
            primary={
              organizerUrl ? (
                <ButtonLink
                  render={
                    <OutboundLink
                      url={organizerUrl}
                      goPath={outboundPathForDetail(eventPath(event.id))}
                    >
                      See {nextDay} with the organizer
                    </OutboundLink>
                  }
                >
                  See {nextDay} with the organizer
                </ButtonLink>
              ) : null
            }
            note={
              organizerUrl
                ? `Opens ${displayHost(organizerUrl) ?? organizerUrl}`
                : null
            }
            send={
              <SendLink
                kind="event"
                path={page.path}
                title={page.heading}
                label="Send"
              />
            }
          />
          <nav className={styles["links"]} aria-label="More events">
            {places.length === 1 && places[0]?.path ? (
              <Link href={places[0].path} className="focus-blue">
                More at {places[0].name}
              </Link>
            ) : null}
            {topics.map((topic) => (
              <Link key={topic.slug} href={topic.path} className="focus-blue">
                {topic.heading}
              </Link>
            ))}
            {page.hostPath ? (
              <Link href={page.hostPath} className="focus-blue">
                About {page.hostName}
              </Link>
            ) : null}
            <Link href="/events" className="focus-blue">
              All Buffalo and WNY events
            </Link>
          </nav>
        </div>
      }
    >
      <DetailSection id="dates" title="Dates" count={summary.upcomingCount}>
        <ProgramDates
          name={page.heading}
          rows={page.rows}
          places={places.length}
        />
      </DetailSection>
      <SourceSays
        title={`What ${page.hostName} says`}
        cost={null}
        description={page.says}
        credit={`From ${displayHost(event.sourceUrl) ?? event.sourceUrl}`}
      />
      <EventFacts
        title="Event details"
        facts={facts}
        notices={[
          "Check the time, cost, and available places with the organizer before going.",
        ]}
      />
    </EventRecord>
  );
}

function Places({ places }: { places: readonly PlaceLink[] }) {
  return (
    <>
      {places.map((place) => (
        <span key={place.name} className="block">
          {place.path ? (
            <Link href={place.path}>{place.name}</Link>
          ) : (
            place.name
          )}
          {place.address ? `, ${place.address}` : ""}
        </span>
      ))}
    </>
  );
}
