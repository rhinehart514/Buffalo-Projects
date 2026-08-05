import type { Metadata } from "next";

import { todayIso } from "./_components/shared";
import { EventsScreen } from "./screen";

import { ROOMS } from "@/data/buffalo-events";

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";
const SITE_NAME = "Buffalo Projects";

const DESCRIPTION =
  "See upcoming meetups, talks, and build events around Western New York, then help shape the next Buffalo Projects cohorts.";

const today = todayIso();
const publishedRooms = ROOMS.filter(
  (room) =>
    room.isRecurring || Boolean(room.startDate && room.startDate >= today),
).sort((a, b) => {
  const aDate = a.startDate && a.startDate >= today ? a.startDate : null;
  const bDate = b.startDate && b.startDate >= today ? b.startDate : null;
  if (!aDate && !bDate) {
    return 0;
  }
  if (!aDate) {
    return 1;
  }
  if (!bDate) {
    return -1;
  }
  return aDate.localeCompare(bDate);
});

export const metadata: Metadata = {
  title: "Buffalo Builder Calendar",
  description: DESCRIPTION,
  openGraph: {
    title: "Buffalo Builder Calendar | Buffalo Projects",
    description: DESCRIPTION,
    url: `${SITE_URL}/events`,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Builder Calendar | Buffalo Projects",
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
  name: "Buffalo builder calendar",
  description: DESCRIPTION,
  numberOfItems: publishedRooms.length,
  itemListElement: publishedRooms.slice(0, 50).map((room, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: room.name,
    url: room.sourceUrl,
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
