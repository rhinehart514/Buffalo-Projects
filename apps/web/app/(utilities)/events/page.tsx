import type { Metadata } from "next";

import { eventPath, PUBLIC_EVENTS } from "@/events/publicIndex";
import { PublicMapPage } from "@/map/PublicMapPage";

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Events in Buffalo";
const DESCRIPTION =
  "Explore source-attributed meetups, talks, workshops, and other events happening around Buffalo and Western New York.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/events`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: { canonical: `${SITE_URL}/events` },
  robots: { index: true, follow: true },
};

const ITEM_LIST_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: TITLE,
  description: DESCRIPTION,
  numberOfItems: PUBLIC_EVENTS.length,
  itemListElement: PUBLIC_EVENTS.slice(0, 50).map((event, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: event.name,
    url: `${SITE_URL}${eventPath(event)}`,
  })),
};

export default function EventsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ITEM_LIST_JSON_LD) }}
      />
      <PublicMapPage cohortSource="calendar" />
    </>
  );
}
