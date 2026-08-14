import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  eventPath,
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
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Events",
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
  const hasUpcomingDate = Boolean(
    event.startDate && event.startDate >= new Date().toISOString().slice(0, 10),
  );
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
      ...(hasUpcomingDate
        ? [
            {
              "@type": "Event",
              "@id": `${pageUrl}#event`,
              name: event.name,
              description: `${event.type} for ${event.audience}, hosted by ${event.host}.`,
              startDate: event.startDate,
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
    <main className="min-h-screen bg-black text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <header className="border-b border-border">
        <div className="mx-auto w-full max-w-[1080px] px-5 py-10 sm:px-8 sm:py-16">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
            Buffalo events / Independently hosted
          </p>
          <h1 className="mt-5 max-w-[850px] text-[38px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[56px]">
            {event.name}
          </h1>
          <p className="mt-4 text-[15px] leading-6 text-foreground-secondary">
            Hosted by {event.host} · {event.dateOrCadence}
          </p>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1080px] gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <section aria-labelledby="event-details">
          <h2 id="event-details" className="text-[24px] font-medium">
            Event details
          </h2>
          <dl className="mt-6 border-t border-border">
            {facts.map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-[130px_minmax(0,1fr)] gap-5 border-b border-border py-4 text-[12px] leading-5"
              >
                <dt className="text-foreground-tertiary">{label}</dt>
                <dd className="text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <a
            href={event.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="focus-blue mt-8 inline-flex min-h-11 items-center border border-blue-400 px-5 text-[12px] font-medium text-blue-300 hover:bg-blue-400/10"
          >
            Confirm details with {event.host} ↗
          </a>
        </section>

        <aside className="lg:border-l lg:border-border lg:pl-8">
          {event.imagePath ? (
            <a href={event.sourceUrl} target="_blank" rel="noreferrer">
              <img
                src={event.imagePath}
                alt={event.imageAlt ?? ""}
                className="aspect-square w-full border border-border bg-white object-contain"
              />
            </a>
          ) : null}
          <p className="mt-5 text-[11px] leading-5 text-foreground-secondary">
            This listing is external context. Buffalo Projects does not operate
            or confirm this event. The organizer source remains final authority.
          </p>
          <Link
            href="/events"
            className="focus-blue mt-5 inline-flex min-h-11 items-center text-[12px] text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
          >
            Browse all Buffalo events
          </Link>
        </aside>
      </div>
    </main>
  );
}
