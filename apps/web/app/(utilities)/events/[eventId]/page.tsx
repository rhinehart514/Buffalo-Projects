import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PublicDetail } from "@/components/public/PublicDetail";
import styles from "@/components/public/PublicDetail.module.css";
import {
  findComposedEvent,
  findComposedOrganization,
} from "@/composition/runtime";
import { eventDateRange } from "@/events/eventTiming";
import { RELEVANCE_CATEGORY_LABELS } from "@/events/schema";
import {
  organizationEntityId,
  organizationPageUrl,
} from "@/organizations/search";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { getPublicSpaceForEvent } from "@/spaces/eventLinkage";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";

export const dynamicParams = false;
export const revalidate = 3600;

interface Props {
  params: Promise<{ eventId: string }>;
}

function eventDescription(
  view: NonNullable<ReturnType<typeof findComposedEvent>>["view"],
) {
  return `${view.name}, hosted by ${view.host}. ${view.dateOrCadence}. ${view.venue}. Check the credited organizer source for final details.`;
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

export function generateStaticParams() {
  return getBuffaloNowProjection().data.events.map((event) => ({
    eventId: event.id,
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { eventId } = await params;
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
      index: view.occurrenceDates.some(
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
      images: view.imagePath ? [view.imagePath] : undefined,
    },
    twitter: {
      card: view.imagePath ? "summary_large_image" : "summary",
      title,
      description,
      images: view.imagePath ? [view.imagePath] : undefined,
    },
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { eventId } = await params;
  const composed = findComposedEvent(eventId);
  if (!composed) {
    notFound();
  }
  const { record, view } = composed;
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
      ...(upcomingDate
        ? [
            {
              "@type": "Event",
              "@id": `${pageUrl}#event`,
              name: view.name,
              description: `${view.type} for ${view.audience}, hosted by ${view.host}.`,
              startDate: upcomingDate,
              eventStatus: "https://schema.org/EventScheduled",
              eventAttendanceMode: view.venue.toLowerCase().includes("online")
                ? "https://schema.org/OnlineEventAttendanceMode"
                : "https://schema.org/OfflineEventAttendanceMode",
              location: {
                "@type": "Place",
                name: view.venue,
              },
              organizer: host
                ? {
                    "@type": "Organization",
                    "@id": organizationEntityId(host.slug),
                    name: host.displayName,
                    url:
                      host.canonicalWebsite ?? organizationPageUrl(host.slug),
                  }
                : {
                    "@type": "Organization",
                    name: view.host,
                    url: sourceContinuationUrl,
                  },
              url: sourceContinuationUrl,
              image: view.imagePath
                ? [`${SITE_URL}${view.imagePath}`]
                : undefined,
            },
          ]
        : []),
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Buffalo events",
            item: `${SITE_URL}/events`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: view.name,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  const facts = [
    ["Host", view.host],
    ["Date or cadence", readableSchedule(view.dateOrCadence)],
    ["Venue", view.venue],
    ["Audience", view.audience],
    ["Type", view.type],
    ["Status", view.status],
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
      summary={`${view.type.charAt(0).toUpperCase()}${view.type.slice(1)} for ${view.audience}. Hosted at ${view.venue}.`}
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
          <a
            href={sourceContinuationUrl}
            target="_blank"
            rel="noreferrer"
            className={styles["primary"]}
          >
            View event & registration ↗
          </a>
          <Link href="/events" className={styles["secondary"]}>
            Browse all events
          </Link>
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
