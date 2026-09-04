import type { Metadata } from "next";

import { getPublicMapFieldProjectionWithPublishedSpaces } from "@/composition/publicMap";
import { serializeJsonLd } from "@/lib/jsonLd";
import { PublicMapPage } from "@/map/PublicMapPage";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

export const revalidate = 3600;

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Jobs across Buffalo and Western New York";
const DESCRIPTION =
  "Search a source-attributed map of Buffalo and Western New York openings and apply directly with the organization that posted each role.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/jobs` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/jobs`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
  robots: { index: true, follow: true },
};

const jobsProjection = getBuffaloNowProjection();

const ITEM_LIST_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: TITLE,
  description: DESCRIPTION,
  numberOfItems: jobsProjection.data.jobs.length,
  itemListElement: jobsProjection.data.jobs.slice(0, 50).map((job, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: job.title,
    url: `${SITE_URL}${job.detailPath}`,
  })),
};

export default async function JobsMapPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(ITEM_LIST_JSON_LD),
        }}
      />
      <PublicMapPage
        field={await getPublicMapFieldProjectionWithPublishedSpaces()}
      />
    </>
  );
}
