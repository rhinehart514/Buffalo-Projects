import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import styles from "@/components/public/PublicDetail.module.css";
import { findComposedEvent } from "@/composition/runtime";
import { serializeJsonLd } from "@/lib/jsonLd";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const SITE_URL = "https://buffaloprojects.com";

export const dynamicParams = false;

interface Props {
  params: Promise<{ eventId: string }>;
}

function eventDescription(
  view: NonNullable<ReturnType<typeof findComposedEvent>>["view"],
) {
  return `${view.name}, hosted by ${view.host}. ${view.dateOrCadence}. ${view.venue}. Check the credited organizer source for final details.`;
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
        (date) => date >= new Date().toISOString().slice(0, 10),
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
  const { view } = composed;
  const sourceContinuationUrl = view.continuationUrl ?? view.sourceUrl;
  const pageUrl = `${SITE_URL}${view.detailPath}`;
  const today = new Date().toISOString().slice(0, 10);
  const upcomingDate =
    view.occurrenceDates.find((date) => date >= today) ?? null;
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
              organizer: {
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
    ["Date or cadence", view.dateOrCadence],
    ["Venue", view.venue],
    ["Audience", view.audience],
    ["Type", view.type],
    ["Status", view.status],
  ] as const;

  return (
    <main className={styles["page"]}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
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
              data-long-title={view.name.length > 52 || undefined}
            >
              {view.name}
            </h1>
            <p className={styles["subtitle"]}>
              Hosted by {view.host} · {view.dateOrCadence}
            </p>
            <p className={styles["summary"]}>
              Buffalo Projects makes this event easier to find. The organizer
              owns the event and remains the final source for attendance
              details.
            </p>
          </header>
          <div
            className={`${styles["card"]} ${styles["media"]}`}
            data-contain={view.imagePath ? "false" : "true"}
          >
            {view.imagePath ? (
              <img src={view.imagePath} alt={view.imageAlt ?? ""} />
            ) : (
              <div className={styles["monogram"]}>
                {view.host.slice(0, 2).toUpperCase()}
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
              href={sourceContinuationUrl}
              target="_blank"
              rel="noreferrer"
              className={styles["primary"]}
            >
              Open {view.host} ↗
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
