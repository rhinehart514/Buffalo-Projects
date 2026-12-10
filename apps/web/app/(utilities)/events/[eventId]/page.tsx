import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { endedEventLinks } from "./endedEventLinks";
import {
  eventMetaDescription,
  eventPageTitle,
  eventPlace,
  type EventPlace,
  longEventDate,
  sourceDescription,
} from "./eventPageMeta";
import { EventFacts, EventRecord, SourceSays } from "./EventRecord";
import own from "./EventRecord.module.css";
import { EventStatus } from "./EventStatus";
import { Lineup, TakeASpot } from "./Lineup";
import { relatedEvents, type RelatedEventLink } from "./relatedEvents";

import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import { SendLink } from "@/components/common/SendLink";
import { PublicDetail } from "@/components/public/PublicDetail";
import styles from "@/components/public/PublicDetail.module.css";
import { nativeEventFor } from "@/composition/nativeEvents";
import {
  compilePublishedEventObject,
  type ComposedEventObject,
  findComposedOrganization,
} from "@/composition/runtime";
import { findEndedEvent, type EndedEvent } from "@/events/endedEvent";
import {
  endedEventStructuredData,
  eventStructuredData,
} from "@/events/eventStructuredData";
import {
  eventDateRange,
  parseLocalEventTiming,
  statesEndTime,
} from "@/events/eventTiming";
import { collectPastEventEntries } from "@/events/history";
import {
  eventHistoryLines,
  historySentence,
  hostHistory,
} from "@/events/hostHistory";
import { EventImageCredit } from "@/events/ImageCredit";
import { findClosedEventRecord } from "@/events/liveRecords";
import type { ClosedEvent } from "@/events/organizationRecord";
import { resolvePastEventRedirect } from "@/events/pastEventRedirect";
import { eventUpcomingDate } from "@/events/publicIndex";
import { readEventContext } from "@/events/readContext";
import { RELEVANCE_CATEGORY_LABELS } from "@/events/schema";
import { seriesForEvent, seriesPath } from "@/events/series";
import {
  eventTimeLabel,
  eventTopicPath,
  eventTopicsFor,
} from "@/events/topics";
import { venueForEvent, venuePath } from "@/events/venuePages";
import {
  admissionWord,
  eventDayLabel,
  eventStartLabel,
  venuePhoto,
} from "@/events/venuePhoto";
import { eventVenueLabel, isVenuePlaceholder } from "@/events/venues";
import { targetIdFromHref } from "@/interest/contracts";
import { InterestControl } from "@/interest/InterestControl";
import { breadcrumbList } from "@/lib/jsonLd";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { metaDescription } from "@/lib/searchSnippet";
import { cn } from "@/lib/utils";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/organizations/search";
import { GoingPanel } from "@/presence/GoingPanel";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

// Events published since the build render on first visit (readEventContext);
// an id nobody published is still a 404.
export const dynamicParams = true;
export const revalidate = 3600;

interface Props {
  params: Promise<{ eventId: string }>;
}

type ComposedEvent = ComposedEventObject;

/** The occurrence a page is about: the next one, else the first published. */
function pageDate(record: ComposedEvent["record"], today: string) {
  return eventUpcomingDate(record, today) ?? record.occurrenceDates[0] ?? null;
}

function eventDescription({ record, view }: ComposedEvent, today: string) {
  return eventMetaDescription({
    name: view.name,
    venue: view.venue,
    host: view.host,
    dateOrCadence: view.dateOrCadence,
    date: pageDate(record, today),
    schedule: readableSchedule(view.dateOrCadence),
    admission: record.admission,
    description: sourceDescription(record),
  });
}

/** "At X." for a place, "Online." for virtual, nothing when unknown. */
function venueSentence(venue: string | null): string {
  if (!venue) {
    return "";
  }
  // "Hosted by" is said once, in the line under the title.
  return venue === "Online" ? " Online." : ` At ${venue}.`;
}

function readableSchedule(value: string): string {
  const range = eventDateRange(value);
  if (range) {
    return `${formatBuffaloDate(range.startDate, { weekday: "short", month: "short" })} to ${formatBuffaloDate(range.endDate, { weekday: "short", month: "short" })}`;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:\s+(.+))?$/.exec(value);
  if (!match) {
    return value;
  }
  const [, year, month, day, time] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const label = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  return time ? `${label} · ${time}` : label;
}

/**
 * When Buffalo Projects last successfully read the event's source (its
 * organizer's feed, or the cited page of a hand-entered row), or a plain
 * statement that it does not know. The snapshot's own time is never used: a
 * row kept after a failed read was not read then.
 */
function lastCheckedLabel(record: {
  sourceCheckedAt?: string | undefined;
  feedId: string | null;
}): string {
  const where =
    record.feedId === null ? "the organizer’s page" : "the organizer’s feed";
  if (record.sourceCheckedAt) {
    return `${formatBuffaloDate(record.sourceCheckedAt, { hour: "numeric", minute: "2-digit" })}, from ${where}`;
  }
  return record.feedId === null
    ? "Not recorded yet. Entered by hand from the organizer’s page; confirm the details with the organizer."
    : "Not recorded yet. Confirm the details with the organizer.";
}

/** "sheas.org", the organizer's site as its link names it. */
function sourceSite(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./u, "");
  } catch {
    return url;
  }
}

/** "from sheas.org · checked Dec 10, 11:05 AM", under the one action. */
function checkedLine(record: {
  sourceCheckedAt?: string | undefined;
  sourceUrl: string;
}): string {
  const checked = record.sourceCheckedAt
    ? `checked ${formatBuffaloDate(record.sourceCheckedAt, { year: undefined, month: "short", hour: "numeric", minute: "2-digit" })}`
    : "no check recorded yet";
  return `from ${sourceSite(record.sourceUrl)} · ${checked}`;
}

/** The page's few figures: the date, the stated start, the stated cost. */
function eventFigures(
  record: { admission?: "free" | "paid" | undefined },
  dateOrCadence: string,
  date: string | null,
  today: string,
) {
  const start = date ? eventStartLabel(dateOrCadence, date) : null;
  const cost = admissionWord(record.admission);
  return [
    ...(date ? [{ label: "Date", value: eventDayLabel(date, today) }] : []),
    ...(start ? [{ label: "Starts", value: start }] : []),
    ...(cost ? [{ label: "Cost", value: cost }] : []),
  ];
}

/**
 * Nothing is prebuilt: pages render on first request and stay cached (ISR).
 * Prebuilding every one made App Hosting deploys spend ten minutes rendering
 * pages most visitors never open. Unknown params still 404 through notFound().
 */
export function generateStaticParams(): Array<{ eventId: string }> {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ eventId }, context] = await Promise.all([
    params,
    readEventContext(),
  ]);
  const composed = composeEvent(
    context.events.find((event) => event.id === eventId),
  );
  if (!composed) {
    const closed = findClosedEventRecord(eventId);
    if (closed) {
      return {
        title: `${closed.record.name} — closed by ${closed.organizationName}`,
        robots: { index: false, follow: true },
      };
    }
    const ended = findEndedEvent(eventId, {
      today: context.today,
      records: context.records,
      ledger: context.firstSeen,
    });
    if (ended) {
      return endedEventMetadata(ended, context.today);
    }
    return {
      title: "Event not found",
      robots: { index: false, follow: false },
    };
  }
  const { record, view } = composed;
  const today = todayIso();
  const title = eventPageTitle({
    name: view.name,
    venue: view.venue,
    host: view.host,
    date: pageDate(record, today),
    today,
  });
  const description = eventDescription(composed, today);
  return publicPageMetadata({
    path: view.detailPath,
    title: { absolute: title },
    description,
    robots: {
      index: context.searchIndexedEvents.some(
        (event) => event.id === record.id,
      ),
      follow: true,
    },
    // The opengraph-image next to this page is the preview, with the host's
    // picture inside it; naming an image here would replace it.
    share: {
      title,
      description,
      image: null,
      locale: "en_US",
    },
  });
}

function endedEventMetadata(ended: EndedEvent, today: string): Metadata {
  const place = eventPlace(ended.venue ?? "", ended.name, ended.host);
  const title = eventPageTitle({
    name: ended.name,
    venue: ended.venue ?? "",
    host: ended.host,
    date: ended.date,
    today,
  });
  const description = metaDescription(
    `${ended.name} took place on ${longEventDate(ended.date)}${
      place && place.label !== "Online" ? ` at ${place.label}` : ""
    }, hosted by ${ended.host}. See what ${ended.host} has coming up in Buffalo and Western New York.`,
  );
  return publicPageMetadata({
    path: `/events/${ended.id}`,
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    share: {
      title,
      description,
      image: null,
      locale: "en_US",
    },
  });
}

/**
 * An event that already happened, answered with the facts its source stated:
 * name, host, date, and the venue and organizer link when they were kept. The
 * page says it is over and points to what the host and the program list now.
 */
function EndedEventListing({
  ended,
  context,
}: {
  ended: EndedEvent;
  context: Awaited<ReturnType<typeof readEventContext>>;
}) {
  const { today } = context;
  const pageUrl = `${SITE_URL}/events/${ended.id}`;
  const place = eventPlace(ended.venue ?? "", ended.name, ended.host);
  const past = collectPastEventEntries(
    today,
    context.records,
    context.firstSeen,
  );
  const links = endedEventLinks(ended, context.events, today, past);
  const hostRecord = hostHistory(ended.host, context.events, today, past);
  const dateLabel = longEventDate(ended.date);
  const eventSchema = endedEventStructuredData({
    pageUrl,
    name: ended.name,
    host: ended.host,
    venue: ended.venue ?? "",
    date: ended.date,
    sourceUrl: ended.sourceUrl,
  });
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: ended.name,
        inLanguage: "en-US",
      },
      ...(eventSchema ? [eventSchema] : []),
      breadcrumbList([
        { name: "Buffalo events", url: `${SITE_URL}/events` },
        { name: ended.name, url: pageUrl },
      ]),
    ],
  };
  const facts = [
    ["Host", ended.host],
    ["Date", dateLabel],
    ...(place
      ? ([["Venue", <VenueFact key="venue" place={place} />]] as const)
      : []),
    ["Status", "This event has already happened"],
    ...(hostRecord && hostRecord.pastCount > 0
      ? ([
          [
            "Past events from this host",
            historySentence(hostRecord, "event", today),
          ],
        ] as const)
      : []),
    ...(ended.sourceUrl
      ? ([
          [
            "Source",
            <a
              key="source"
              href={ended.sourceUrl}
              rel="noopener noreferrer nofollow"
            >
              {new URL(ended.sourceUrl).hostname}
            </a>,
          ],
        ] as const)
      : []),
  ] as const;
  return (
    <EventRecord
      structuredData={[schema]}
      eyebrow="Past event"
      title={ended.name}
      subtitle={`Hosted by ${ended.host} · ${dateLabel}`}
      summary={`Took place on ${dateLabel}.${venueSentence(place?.label ?? null)}`}
      host={ended.host}
      photo={venuePhoto({
        name: ended.name,
        venue: ended.venue ?? "",
        host: ended.host,
      })}
      aside={
        <div className={styles["aside"]}>
          <h2 className={styles["asideTitle"]}>What’s next</h2>
          {links.series ? (
            <Link href={links.series.path} className={styles["primary"]}>
              All dates: {links.series.name}
            </Link>
          ) : null}
          {links.topic ? (
            <Link
              href={links.topic.path}
              className={links.series ? styles["secondary"] : styles["primary"]}
            >
              {links.topic.heading}
            </Link>
          ) : null}
          <Link
            href="/events"
            className={
              links.series || links.topic
                ? styles["secondary"]
                : styles["primary"]
            }
          >
            Browse all events
          </Link>
        </div>
      }
    >
      <EventFacts
        title="Event details"
        lead="What the organizer’s listing said before the event happened."
        facts={facts}
      />
      <RelatedList
        title="Next dates"
        label={`Next dates of ${ended.name}`}
        rows={links.seriesDates}
        showName={false}
      />
      <RelatedList
        title={`More from ${ended.host}`}
        label={`More events from ${ended.host}`}
        rows={links.byHost}
      />
    </EventRecord>
  );
}

/** An event its organizer closed: say so, dated, never offer registration. */
function ClosedEventListing({ closed }: { closed: ClosedEvent }) {
  const { record, closedAt, organizationName } = closed;
  const closedOn = formatBuffaloDate(closedAt);
  const note = record.organizationRecord?.note ?? null;
  return (
    <PublicDetail
      structuredData={[]}
      backHref="/events"
      kind="event"
      backLabel="Events"
      eyebrow="Closed by the organizer"
      title={record.name}
      subtitle={`Hosted by ${record.host}`}
      summary={`${organizationName} closed this event on ${closedOn}.`}
      media={{ monogram: record.host.slice(0, 2).toUpperCase() }}
      section={{
        id: "event-details",
        title: "Not happening",
        lead: `${organizationName} told Buffalo Projects this event is off.`,
        facts: [["Closed", closedOn]],
        notices: note
          ? [
              <span key="note">
                <strong>Note from the organizer.</strong> {note}
              </span>,
            ]
          : [],
      }}
      aside={
        <div className={styles["aside"]}>
          <h2 className={styles["asideTitle"]}>Keep looking</h2>
          <Link href="/events" className={styles["primary"]}>
            Browse all events
          </Link>
        </div>
      }
    />
  );
}

export default async function EventDetailPage({ params }: Props) {
  const [{ eventId }, context] = await Promise.all([
    params,
    readEventContext(),
  ]);
  const composed = composeEvent(
    context.events.find((event) => event.id === eventId),
  );
  if (!composed) {
    const closed = findClosedEventRecord(eventId);
    if (closed) {
      return <ClosedEventListing closed={closed} />;
    }
    // A past event keeps its page, and its rankings, while we hold its facts.
    const ended = findEndedEvent(eventId, {
      today: context.today,
      records: context.records,
      ledger: context.firstSeen,
    });
    if (ended) {
      return <EndedEventListing ended={ended} context={context} />;
    }
    // With no facts to show, it moves to its series or topic instead.
    const target = resolvePastEventRedirect(eventId, {
      today: context.today,
      events: context.events,
      records: context.records,
      ledger: context.firstSeen,
      past: collectPastEventEntries(
        context.today,
        context.records,
        context.firstSeen,
      ),
    });
    if (target) {
      permanentRedirect(target);
    }
    notFound();
  }
  const { record, view } = composed;
  const venue = eventVenueLabel(view.venue, view.name);
  const topics = eventTopicsFor(record);
  // A native event: people take a spot on this page, not the organizer's.
  const [hostOrganization, native] = await Promise.all([
    findComposedOrganization(record.organization.id).catch(() => null),
    record.organizationRecord?.lineup
      ? true
      : nativeEventFor(record.id).then(
          (event) => Boolean(event),
          () => false,
        ),
  ]);
  const sourceContinuationUrl = view.continuationUrl ?? view.sourceUrl;
  const host = hostOrganization?.projection.organization;
  const pageUrl = `${SITE_URL}${view.detailPath}`;
  const today = todayIso();
  const upcomingDate = eventUpcomingDate(record, today);
  const ownDescription = sourceDescription(record);
  const place = eventPlace(view.venue, view.name, view.host);
  const time = upcomingDate
    ? eventTimeLabel(view.dateOrCadence, upcomingDate)
    : null;
  // Only a published start and end can make it "happening now".
  const timing = upcomingDate
    ? parseLocalEventTiming(view.dateOrCadence, upcomingDate)
    : null;
  const span = timing && statesEndTime(view.dateOrCadence) ? timing : null;
  const publicEvents = context.events;
  const related = relatedEvents(record, publicEvents, today);
  const series = seriesForEvent(record, publicEvents, today);
  const onRecord = eventHistoryLines(
    record,
    publicEvents,
    today,
    collectPastEventEntries(today, context.records, context.firstSeen),
  );
  const venuePage = venueForEvent(record, publicEvents, today);
  const eventSchema = eventStructuredData({
    pageUrl,
    name: view.name,
    description:
      ownDescription ??
      `${view.type} for ${view.audience}, hosted by ${view.host}.`,
    venue: venue ?? "",
    host: view.host,
    type: view.type,
    audience: view.audience,
    dateOrCadence: view.dateOrCadence,
    upcomingDate,
    registrationUrl: sourceContinuationUrl,
    imageUrl: view.imagePath ? `${SITE_URL}${view.imagePath}` : null,
    admission: record.admission,
    organizer: host
      ? {
          "@id": organizationEntityId(host.slug),
          name: host.displayName,
          url: host.canonicalWebsite ?? organizationPageUrl(host.slug),
        }
      : { name: view.host, url: sourceContinuationUrl },
  });
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: view.name,
        description: eventDescription(composed, today),
        inLanguage: "en-US",
      },
      ...(eventSchema ? [eventSchema] : []),
      breadcrumbList([
        { name: "Buffalo events", url: `${SITE_URL}/events` },
        { name: view.name, url: pageUrl },
      ]),
    ],
  };

  const facts = [
    [
      "Host",
      host ? (
        <Link href={organizationPath(host.slug)}>{view.host}</Link>
      ) : (
        view.host
      ),
    ],
    ...(upcomingDate
      ? ([
          ["Date", longEventDate(upcomingDate)],
          ...(time ? ([["Time", time]] as const) : []),
          ...(record.isRecurring || record.occurrenceDates.length > 1
            ? ([["Schedule", readableSchedule(view.dateOrCadence)]] as const)
            : []),
        ] as const)
      : ([["Date or cadence", readableSchedule(view.dateOrCadence)]] as const)),
    // Counted from dates Buffalo Projects saw listed, never a stated cadence.
    ...(onRecord.series
      ? ([["Past dates in this series", onRecord.series]] as const)
      : []),
    ...(onRecord.host
      ? ([["Past events from this host", onRecord.host]] as const)
      : []),
    ...(place
      ? ([["Venue", <VenueFact key="venue" place={place} />]] as const)
      : []),
    // An Organization's own event may not say who it's for.
    ...(view.audience.trim() ? ([["Audience", view.audience]] as const) : []),
    ["Type", view.type],
    ...(record.admission
      ? ([
          [
            "Admission",
            record.admission === "free"
              ? "Free, according to the organizer"
              : "Paid, according to the organizer",
          ],
        ] as const)
      : []),
    ["Status", <EventStatus key="status" status={view.status} span={span} />],
    ["Last checked", lastCheckedLabel(record)],
    // Jev decides whether a broad-calendar event is listed; the reason is
    // shown only when the listing's own words back it, checked by code.
    ...(record.relevance?.quote
      ? ([
          [
            "Why it's listed",
            `${RELEVANCE_CATEGORY_LABELS[record.relevance.category]}: “${record.relevance.quote}”`,
          ],
        ] as const)
      : []),
  ] as const;

  // A native event's page leads with its lineup; under it, only when and where.
  const nativeFacts = facts.filter(([label]) =>
    ["Date", "Time", "Venue", "Date or cadence", "Schedule"].includes(label),
  );

  // The host's own picture keeps its place under the head; without one,
  // the venue's photo runs across the top.
  const hostPicture = view.imagePath ? (
    <figure className={styles["figure"]} data-kind="event">
      <div className={styles["media"]} data-contain="false">
        <img
          src={view.imagePath}
          alt={view.imageAlt ?? ""}
          fetchPriority="high"
          decoding="async"
        />
      </div>
      <figcaption className={styles["credit"]}>
        <EventImageCredit event={record} />
      </figcaption>
    </figure>
  ) : null;
  // A feed is the host's calendar; a hand-entered row cites one page.
  const sourceWord = record.feedId === null ? "page" : "calendar";
  const saysTitle = native
    ? `What ${view.host} wrote`
    : `What ${view.host}’s ${sourceWord} says`;

  return (
    <EventRecord
      structuredData={[schema]}
      eyebrow={
        record.organizationRecord?.posted
          ? `Posted by ${record.organizationRecord.organizationName}`
          : "Independently hosted event"
      }
      title={view.name}
      // With a date, the figures beside the name carry when.
      subtitle={
        upcomingDate
          ? `Hosted by ${view.host}`
          : `Hosted by ${view.host} · ${readableSchedule(view.dateOrCadence)}`
      }
      summary={`${view.type.charAt(0).toUpperCase()}${view.type.slice(1)}${view.audience.trim() ? ` for ${view.audience}` : ""}.${venueSentence(venue)}`}
      host={host?.displayName ?? view.host}
      photo={hostPicture ? null : venuePhoto(record)}
      picture={hostPicture}
      figures={eventFigures(
        record,
        view.dateOrCadence,
        upcomingDate ?? pageDate(record, today),
        today,
      )}
      first={native ? <Lineup eventId={record.id} /> : null}
      aside={
        <div className={styles["aside"]}>
          {/* The one primary action: a spot on our own lineup, or the
              organizer's registration. Saying you're going comes second. */}
          {native ? (
            <TakeASpot className={cn(styles["primary"], "mb-5")} />
          ) : (
            <div className="mb-5">
              <h2 className={styles["asideTitle"]}>Plan your visit</h2>
              <p className={styles["trust"]}>
                The organizer’s page has registration and the latest details.
              </p>
              <OutboundLink
                url={sourceContinuationUrl}
                goPath={outboundPathForDetail(view.detailPath)}
                className={styles["primary"]}
              >
                Register with the organizer ↗
              </OutboundLink>
              <p className={own["checked"]}>{checkedLine(record)}</p>
            </div>
          )}
          {upcomingDate && record.occurrenceDates.includes(upcomingDate) ? (
            <GoingPanel
              eventId={record.id}
              date={upcomingDate}
              dateLabel={longEventDate(upcomingDate)}
              secondary
            />
          ) : null}
          {/* A native event asks once: a spot, or just coming. A series also
              offers word of the next one. */}
          {native && !(series && series.upcoming.length >= 2) ? null : (
            <InterestControl
              className="pb-5"
              target={{
                kind: "event",
                id: targetIdFromHref(view.detailPath),
                organizationId: record.organization.id,
              }}
              label={view.name}
              href={view.detailPath}
              organizationName={host?.displayName ?? view.host}
              signedOutDoor={{
                level: "notify",
                sentNote: `Open the link and we’ll let you know on This week when the next one is listed. We keep asking for 90 days. ${host?.displayName ?? view.host} sees a count of people, never your name.`,
              }}
              choices={
                upcomingDate
                  ? [
                      {
                        level: "interested",
                        label: "I’d come",
                        pressed: "Coming",
                      },
                      {
                        level: "notify",
                        label: "Tell me about the next one",
                        pressed: "Telling you",
                      },
                    ]
                  : [
                      {
                        level: "notify",
                        label: "Tell me about the next one",
                        pressed: "Telling you",
                      },
                    ]
              }
            />
          )}
          {upcomingDate ? (
            <SendLink
              className="mb-5 min-h-11"
              kind="event"
              path={view.detailPath}
              title={view.name}
              label="Send to someone going"
            />
          ) : null}
          {/* One action above; everything else is a way to keep looking,
              read as links rather than a stack of equal buttons. */}
          <nav className={styles["links"]} aria-label="More events">
            {series && series.upcoming.length >= 2 ? (
              <Link href={seriesPath(series.slug)} className="focus-blue">
                All dates: {series.name}
              </Link>
            ) : null}
            {venuePage ? (
              <Link href={venuePath(venuePage.slug)} className="focus-blue">
                More at {venuePage.name}
              </Link>
            ) : null}
            {topics.map((topic) => (
              <Link
                key={topic.slug}
                href={eventTopicPath(topic.slug)}
                className="focus-blue"
              >
                {topic.heading}
              </Link>
            ))}
            {hostOrganization ? (
              <Link
                href={organizationPath(
                  hostOrganization.projection.organization.slug,
                )}
                className="focus-blue"
              >
                About {hostOrganization.projection.organization.displayName}
              </Link>
            ) : null}
            <Link href="/events" className="focus-blue">
              All Buffalo and WNY events
            </Link>
          </nav>
        </div>
      }
    >
      <EventFacts
        // The host wrote a native event's page: no source to credit or check.
        title={native ? "When and where" : "Event details"}
        lead={
          native
            ? ""
            : "Published information from the credited organizer source."
        }
        facts={native ? nativeFacts : facts}
        notices={[
          ...(native
            ? []
            : [
                "Check the time, cost, and available places with the organizer before going.",
              ]),
          ...(record.organizationRecord?.note
            ? [
                `Note from ${record.organizationRecord.organizationName}: ${record.organizationRecord.note}`,
              ]
            : []),
          ...(record.organizationRecord?.alsoListedAt
            ? [
                <span key="also-listed">
                  A source also lists this event:{" "}
                  <a
                    href={record.organizationRecord.alsoListedAt}
                    rel="noopener noreferrer nofollow"
                  >
                    {new URL(record.organizationRecord.alsoListedAt).hostname}
                  </a>
                  .
                </span>,
              ]
            : []),
        ]}
      />
      <SourceSays
        title={saysTitle}
        quotes={[
          ["Title", record.name],
          ["Where", isVenuePlaceholder(record.venue) ? null : record.venue],
          // A date the source wrote as a cadence is its own words; a dated
          // listing is already in the figures above.
          [
            "When",
            /^\d{4}-\d{2}-\d{2}/u.test(record.dateOrCadence)
              ? null
              : record.dateOrCadence,
          ],
        ]}
        cost={
          native
            ? null
            : record.admission === "free"
              ? "Free, as the listing states"
              : record.admission === "paid"
                ? "Paid, as the listing states"
                : `The ${sourceWord} doesn’t say`
        }
        description={ownDescription}
        credit={native ? null : `F${checkedLine(record).slice(1)}`}
      />
      <RelatedList
        title="Next dates"
        label={`Next dates of ${view.name}`}
        rows={related.seriesDates}
        showName={false}
      />
      <RelatedList
        title={`More at ${place?.label ?? "this venue"}`}
        label={`More events at ${place?.label ?? "this venue"}`}
        rows={related.atVenue}
      />
      <RelatedList
        title={`More from ${view.host}`}
        label={`More events from ${view.host}`}
        rows={related.byHost}
      />
    </EventRecord>
  );
}

function organizationPath(slug: string): string {
  return `/organizations/${encodeURIComponent(slug)}`;
}

function VenueFact({ place }: { place: EventPlace }) {
  return (
    <>
      {place.label}
      {place.address && !place.label.includes(place.address) ? (
        <>
          <br />
          {place.address}
        </>
      ) : null}
      {place.mapUrl ? (
        <>
          <br />
          <a href={place.mapUrl} target="_blank" rel="noopener noreferrer">
            Map ↗
          </a>
        </>
      ) : null}
    </>
  );
}

function RelatedList({
  title,
  label,
  rows,
  showName = true,
}: {
  title: string;
  label: string;
  rows: readonly RelatedEventLink[];
  showName?: boolean;
}) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <nav className={styles["links"]} aria-label={label}>
      <h3 className={styles["asideTitle"]}>{title}</h3>
      {rows.map((row) => (
        <Link key={row.id} href={row.path}>
          {showName
            ? `${row.name} · ${row.dateLabel}`
            : longEventDate(row.date)}
        </Link>
      ))}
    </nav>
  );
}

function composeEvent(
  record: ComposedEvent["record"] | undefined,
): ComposedEvent | null {
  if (!record) {
    return null;
  }
  const compiled = compilePublishedEventObject(record);
  if (!compiled.ok) {
    throw new Error(`Published Event failed composition: ${compiled.message}`);
  }
  return { record, surface: compiled.surface, view: compiled.view };
}
