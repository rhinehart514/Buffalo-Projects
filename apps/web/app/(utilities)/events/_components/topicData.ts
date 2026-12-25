import type { Metadata } from "next";

import type { EventsRead } from "@/events/publicIndex";
import type { EventListRow, HostSlugLookup } from "@/events/topicPages";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import { breadcrumbList } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { createDerivedPublicOrganizationLookup } from "@/organizations/publicIndex";
import { organizationReaders } from "@/organizations/publicReaders";

/** Host organization pages derived from the same published events. */
export function hostSlugLookup(
  jobs: PublishedJobsSnapshot,
  events: EventsRead,
): HostSlugLookup {
  const find = createDerivedPublicOrganizationLookup({
    readers: organizationReaders(jobs, events),
  });
  return (organizationId) => find(organizationId)?.slug ?? null;
}

export function listMetadata({
  title,
  description,
  path,
  indexable,
  ownImage = false,
}: {
  title: string;
  description: string;
  path: string;
  indexable: boolean;
  /** True when an `opengraph-image` file next to the page is its preview. */
  ownImage?: boolean;
}): Metadata {
  const url = `${SITE_URL}${path}`;
  const metadata = publicPageMetadata({
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: indexable, follow: true },
    openGraph: {
      title,
      description,
      url,
      siteName: "Buffalo Projects",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  });
  if (!ownImage) {
    metadata.openGraph = { ...metadata.openGraph, images: [SITE_SHARE_IMAGE] };
    metadata.twitter = { ...metadata.twitter, images: [SITE_SHARE_IMAGE.url] };
  }
  return metadata;
}

/**
 * BreadcrumbList plus an ItemList of event page URLs. Each event page carries
 * its own full Event object, so the list does not repeat them.
 */
export function listStructuredData({
  path,
  name,
  description,
  crumbs,
  rows,
}: {
  path: string;
  name: string;
  description: string;
  crumbs: readonly { name: string; path: string }[];
  rows: readonly EventListRow[];
}) {
  const url = `${SITE_URL}${path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#webpage`,
        url,
        name,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: { "@id": `${url}#list` },
      },
      {
        "@type": "ItemList",
        "@id": `${url}#list`,
        numberOfItems: rows.length,
        itemListElement: rows.slice(0, 100).map((row, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: row.name,
          url: `${SITE_URL}${row.path}`,
        })),
      },
      breadcrumbList(
        crumbs.map((crumb) => ({
          name: crumb.name,
          url: `${SITE_URL}${crumb.path}`,
        })),
      ),
    ],
  };
}
