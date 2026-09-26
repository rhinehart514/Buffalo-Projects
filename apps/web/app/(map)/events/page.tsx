import type { Metadata } from "next";

import { getPublicMapFieldProjectionWithPublishedSpaces } from "@/composition/publicMap";
import { serializeJsonLd } from "@/lib/jsonLd";
import { PublicMapPage } from "@/map/PublicMapPage";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Buffalo Events, Networking & Workshops | Buffalo Projects";
const DESCRIPTION =
  "Find upcoming Buffalo and Western New York events, including startup meetups, networking, talks, and workshops. Check dates and register with the organizer.";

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

function itemListJsonLd() {
  const eventsProjection = getBuffaloNowProjection();
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${SITE_URL}/events#list`,
    url: `${SITE_URL}/events`,
    name: TITLE,
    description: DESCRIPTION,
    numberOfItems: eventsProjection.data.events.length,
    itemListElement: eventsProjection.data.events
      .slice(0, 50)
      .map((event, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: event.name,
        url: `${SITE_URL}${event.detailPath}`,
      })),
  };
}

export default async function EventsMapPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(itemListJsonLd()),
        }}
      />
      <PublicMapPage
        field={await getPublicMapFieldProjectionWithPublishedSpaces()}
      />
    </>
  );
}
