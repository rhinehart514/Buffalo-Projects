import type { Metadata } from "next";

import { EventsScreen } from "./screen";

import { eventPath, PUBLIC_EVENTS } from "@/events/publicIndex";

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Events in Buffalo";

const DESCRIPTION =
  "Meetups, talks, workshops, and other things happening around Western New York.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/events`,
    siteName: TITLE,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/events`,
  },
  robots: {
    index: true,
    follow: true,
  },
};

const ITEM_LIST_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: TITLE,
  description: DESCRIPTION,
  numberOfItems: PUBLIC_EVENTS.length,
  itemListElement: PUBLIC_EVENTS.slice(0, 50).map((room, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: room.name,
    url: `${SITE_URL}${eventPath(room)}`,
  })),
};

export default function EventsPage() {
  return (
    <div className="min-h-screen bg-black text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ITEM_LIST_JSON_LD) }}
      />
      <EventsScreen />
    </div>
  );
}
