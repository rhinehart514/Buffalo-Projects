import type { Metadata } from "next";

import { NewThisWeekView } from "./NewThisWeekView";

import { BUFFALO_PROJECTS_ORGANIZATION, serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { selectNewThisWeek } from "@/queries/newThisWeek";

const SITE_URL = PUBLIC_SITE_URL;
const PAGE_URL = `${SITE_URL}/new-this-week`;
const title = "New this week in Buffalo and WNY";
const description =
  "Jobs and upcoming events that first appeared in the Buffalo Projects index during the past seven days.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: title },
  description,
  alternates: { canonical: PAGE_URL },
});

export default function NewThisWeekPage() {
  const update = selectNewThisWeek(getBuffaloNowProjection());
  const listed = [
    ...update.events.map((event) => ({
      name: event.name,
      path: event.detailPath,
    })),
    ...update.jobs.map((job) => ({
      name: `${job.title} at ${job.employer}`,
      path: job.detailPath,
    })),
  ];
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${PAGE_URL}#webpage`,
    url: PAGE_URL,
    name: title,
    description,
    inLanguage: "en-US",
    dateModified: update.asOf,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    publisher: BUFFALO_PROJECTS_ORGANIZATION,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: listed.length,
      itemListElement: listed.slice(0, 100).map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: `${SITE_URL}${item.path}`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <NewThisWeekView title={title} update={update} />
    </>
  );
}
