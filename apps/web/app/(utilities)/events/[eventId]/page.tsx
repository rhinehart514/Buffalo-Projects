import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import styles from "@/components/public/PublicDetail.module.css";
import {
  eventPath,
  eventUpcomingDate,
  findPublicEvent,
  PUBLIC_EVENTS,
} from "@/events/publicIndex";

const SITE_URL = "https://buffaloprojects.com";

interface Props {
  params: Promise<{ eventId: string }>;
}

function eventDescription(
  event: NonNullable<ReturnType<typeof findPublicEvent>>,
) {
  return `${event.name}, hosted by ${event.host}. ${event.dateOrCadence}. ${event.venue}. Check the credited organizer source for final details.`;
}

export function generateStaticParams() {
  return PUBLIC_EVENTS.map((event) => ({ eventId: event.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { eventId } = await params;
  const event = findPublicEvent(eventId);
  if (!event) {
    return { title: "Event not found" };
  }
  const title = `${event.name} — Buffalo and WNY events`;
  const description = eventDescription(event);
  const url = `${SITE_URL}${eventPath(event)}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: eventUpcomingDate(event) !== null, follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
      images: event.imagePath ? [event.imagePath] : undefined,
    },
    twitter: {
      card: event.imagePath ? "summary_large_image" : "summary",
      title,
      description,
      images: event.imagePath ? [event.imagePath] : undefined,
    },
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { eventId } = await params;
  const event = findPublicEvent(eventId);
  if (!event) {
    notFound();
  }
  const pageUrl = `${SITE_URL}${eventPath(event)}`;
  const upcomingDate = eventUpcomingDate(event);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: event.name,
        description: eventDescription(event),
        inLanguage: "en-US",
      },
      ...(upcomingDate
        ? [
            {
              "@type": "Event",
              "@id": `${pageUrl}#event`,
              name: event.name,
              description: `${event.type} for ${event.audience}, hosted by ${event.host}.`,
              startDate: upcomingDate,
              eventStatus: "https://schema.org/EventScheduled",
              eventAttendanceMode: event.venue.toLowerCase().includes("online")
                ? "https://schema.org/OnlineEventAttendanceMode"
                : "https://schema.org/OfflineEventAttendanceMode",
              location: {
                "@type": "Place",
                name: event.venue,
              },
              organizer: {
                "@type": "Organization",
                name: event.host,
                url: event.sourceUrl,
              },
              url: event.sourceUrl,
              image: event.imagePath
                ? [`${SITE_URL}${event.imagePath}`]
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
            name: event.name,
            item: pageUrl,
          },
        ],
      },
    ],
  };

  const facts = [
    ["Host", event.host],
    ["Date or cadence", event.dateOrCadence],
    ["Venue", event.venue],
    ["Audience", event.audience],
    ["Type", event.type],
    ["Status", event.status],
  ] as const;

  return (
    <main className={styles["page"]}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <div className={styles["wrap"]}>
        <Link href="/events" className={styles["back"]}>
          ← Back to events on the map
        </Link>
        <div className={styles["hero"]}>
          <header className={`${styles["card"]} ${styles["copy"]}`}>
            <p className={styles["eyebrow"]}>Independently hosted event</p>
            <h1
              className={styles["title"]}
              data-long-title={event.name.length > 52 || undefined}
            >
              {event.name}
            </h1>
            <p className={styles["subtitle"]}>
              Hosted by {event.host} · {event.dateOrCadence}
            </p>
            <p className={styles["summary"]}>
              Buffalo Projects makes this event easier to find. The organizer
              owns the event and remains the final source for attendance
              details.
            </p>
          </header>
          <div
            className={`${styles["card"]} ${styles["media"]}`}
            data-contain={event.imagePath ? "false" : "true"}
          >
            {event.imagePath ? (
              <img src={event.imagePath} alt={event.imageAlt ?? ""} />
            ) : (
              <div className={styles["monogram"]}>
                {event.host.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
        </div>
        <div className={styles["body"]}>
          <section
            className={`${styles["card"]} ${styles["section"]}`}
            aria-labelledby="event-details"
          >
            <h2 id="event-details">Event details</h2>
            <p className={styles["sectionLead"]}>
              Published information from the credited organizer source.
            </p>
            <dl className={styles["facts"]}>
              {facts.map(([label, value]) => (
                <div key={label} className={styles["fact"]}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className={styles["notice"]}>
              This is external context, not Buffalo Projects programming. Check
              time, access, cost, and availability with the organizer before
              going.
            </div>
          </section>
          <aside className={`${styles["card"]} ${styles["aside"]}`}>
            <h2 className={styles["asideTitle"]}>Confirm with the organizer</h2>
            <p className={styles["trust"]}>
              The credited source remains final authority for this event.
            </p>
            <a
              href={event.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className={styles["primary"]}
            >
              Open {event.host} ↗
            </a>
            <Link href="/events" className={styles["secondary"]}>
              Browse all events
            </Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
