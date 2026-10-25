import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { OutboundLink } from "@/components/common/OutboundLink";
import { PublicDetail } from "@/components/public/PublicDetail";
import styles from "@/components/public/PublicDetail.module.css";
import {
  findComposedEvent,
  findComposedOrganization,
} from "@/composition/runtime";
import {
  eventStructuredData,
  eventVenueLabel,
} from "@/events/eventStructuredData";
import { eventDateRange } from "@/events/eventTiming";
import { isSearchIndexedEvent } from "@/events/publicIndex";
import { RELEVANCE_CATEGORY_LABELS } from "@/events/schema";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { eventTopicPath, eventTopicsFor } from "@/events/topics";
import { breadcrumbList } from "@/lib/jsonLd";
import { outboundPathForDetail } from "@/lib/outboundLinks";
import { metaDescription } from "@/lib/searchSnippet";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/organizations/search";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { getPublicSpaceForEvent } from "@/spaces/eventLinkage";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";

// Events published since the build render on first visit (syncLiveEvents);
// an id nobody published is still a 404.
export const dynamicParams = true;
export const revalidate = 3600;

interface Props {
  params: Promise<{ eventId: string }>;
}

function eventDescription(
  view: NonNullable<ReturnType<typeof findComposedEvent>>["view"],
) {
  const venue = eventVenueLabel(view.venue, view.name);
  return metaDescription(
    `${view.name}, hosted by ${view.host}. ${readableSchedule(view.dateOrCadence)}.${venue ? ` ${venue}.` : ""} Details and registration at the organizer's source.`,
  );
}

/** "Hosted at X." for a place, "Online." for virtual, nothing when unknown. */
function venueSentence(venue: string | null): string {
  if (!venue) {
    return "";
  }
  return venue === "Online" ? " Online." : ` Hosted at ${venue}.`;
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

export function generateStaticParams() {
  return getBuffaloNowProjection().data.events.map((event) => ({
    eventId: event.id,
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { eventId } = await params;
  await syncLiveEvents();
  const composed = findComposedEvent(eventId);
  if (!composed) {
    return {
      title: "Event not found",
      robots: { index: false, follow: false },
    };
  }
  const { view } = composed;
  const title = `${view.name} — Buffalo and WNY events`;
  const description = eventDescription(view);
  const url = `${SITE_URL}${view.detailPath}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: {
      index:
        // A repeat of a program already indexed under its earliest date stays out.
        isSearchIndexedEvent(composed.record) &&
        view.occurrenceDates.some(
          (date) =>
            date >= todayIso() ||
            Boolean(
              eventDateRange(view.dateOrCadence)?.endDate &&
              eventDateRange(view.dateOrCadence)!.endDate >= todayIso(),
            ),
        ),
      follow: true,
    },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
      images: view.imagePath ? [view.imagePath] : [SITE_SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: view.imagePath ? [view.imagePath] : [SITE_SHARE_IMAGE.url],
    },
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { eventId } = await params;
  await syncLiveEvents();
  const composed = findComposedEvent(eventId);
  if (!composed) {
    notFound();
  }
  const { record, view } = composed;
  const venue = eventVenueLabel(view.venue, view.name);
  const topics = eventTopicsFor(record);
  const space = getPublicSpaceForEvent(record);
  const hostOrganization = await findComposedOrganization(
    record.organization.id,
  ).catch(() => null);
  const sourceContinuationUrl = view.continuationUrl ?? view.sourceUrl;
  const host = hostOrganization?.projection.organization;
  const pageUrl = `${SITE_URL}${view.detailPath}`;
  const today = todayIso();
  const upcomingDate =
    view.occurrenceDates.find(
      (date) =>
        date >= today ||
        Boolean(
          eventDateRange(view.dateOrCadence)?.endDate &&
          eventDateRange(view.dateOrCadence)!.endDate >= today,
        ),
    ) ?? null;
  const eventSchema = eventStructuredData({
    pageUrl,
    name: view.name,
    description: `${view.type} for ${view.audience}, hosted by ${view.host}.`,
    venue: venue ?? "",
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
        description: eventDescription(view),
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
    ["Host", view.host],
    ["Date or cadence", readableSchedule(view.dateOrCadence)],
    ...(venue ? ([["Venue", venue]] as const) : []),
    ["Audience", view.audience],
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
    ["Status", view.status],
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

  return (
    <PublicDetail
      structuredData={[schema]}
      backHref="/events"
      kind="event"
      backLabel="All events"
      eyebrow="Independently hosted event"
      title={view.name}
      subtitle={`Hosted by ${view.host} · ${readableSchedule(view.dateOrCadence)}`}
      summary={`${view.type.charAt(0).toUpperCase()}${view.type.slice(1)} for ${view.audience}.${venueSentence(venue)}`}
      media={{
        src: view.imagePath ?? undefined,
        alt: view.imageAlt ?? "",
        monogram: view.host.slice(0, 2).toUpperCase(),
        contain: !view.imagePath,
      }}
      section={{
        id: "event-details",
        title: "Event details",
        lead: "Published information from the credited organizer source.",
        facts,
        notices: [
          "Check the time, cost, and available places with the organizer before going.",
        ],
      }}
      aside={
        <aside className={`${styles["card"]} ${styles["aside"]}`}>
          <h2 className={styles["asideTitle"]}>Plan your visit</h2>
          <p className={styles["trust"]}>
            See the organizer’s page for registration and the latest details.
          </p>
          <OutboundLink
            url={sourceContinuationUrl}
            goPath={outboundPathForDetail(view.detailPath)}
            className={styles["primary"]}
          >
            View event & registration ↗
          </OutboundLink>
          <Link href="/events" className={styles["secondary"]}>
            Browse all events
          </Link>
          {topics.map((topic) => (
            <Link
              key={topic.slug}
              href={eventTopicPath(topic.slug)}
              className={styles["secondary"]}
            >
              {topic.heading} →
            </Link>
          ))}
          {space ? (
            <Link href={space.links.detail} className={styles["secondary"]}>
              {space.displayName} · {space.statusLabel}
            </Link>
          ) : null}
          {hostOrganization ? (
            <Link
              href={`/organizations/${encodeURIComponent(hostOrganization.projection.organization.slug)}`}
              className={styles["secondary"]}
            >
              {hostOrganization.projection.organization.displayName} ·
              Organization
            </Link>
          ) : null}
        </aside>
      }
    />
  );
}
