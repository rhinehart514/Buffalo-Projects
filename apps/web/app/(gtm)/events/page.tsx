import type { Metadata } from "next";

import { EventsScreen } from "./screen";

import { ROOMS } from "@/data/buffalo-events";

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "A map of the Buffalo rooms where students, founders, developers, and operators build real work — so projects don't disappear after the event ends.";

export const metadata: Metadata = {
  title: "Where Buffalo Builders Ship — Buffalo Projects",
  description: DESCRIPTION,
  openGraph: {
    title: "Where Buffalo Builders Ship — Buffalo Projects",
    description: DESCRIPTION,
    url: `${SITE_URL}/events`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Where Buffalo Builders Ship — Buffalo Projects",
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
  name: "Buffalo builder rooms",
  description: DESCRIPTION,
  numberOfItems: ROOMS.length,
  itemListElement: ROOMS.slice(0, 50).map((room, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: room.name,
    url: room.sourceUrl,
  })),
};

export default function EventsPage() {
  return (
    <div className="h-[100svh] overflow-hidden bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ITEM_LIST_JSON_LD) }}
      />
      <EventsScreen />
    </div>
  );
}
