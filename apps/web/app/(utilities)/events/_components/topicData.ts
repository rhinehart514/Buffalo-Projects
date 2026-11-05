import type { Metadata } from "next";

import type { EventListRow, HostSlugLookup } from "@/events/topicPages";
import { breadcrumbList } from "@/lib/jsonLd";
import {
  PUBLIC_SITE_URL as SITE_URL,
  publicPageMetadata,
} from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { createDerivedPublicOrganizationLookup } from "@/organizations/publicIndex";

/** Host organization pages derived from the same published events. */
export function hostSlugLookup(): HostSlugLookup {
  const find = createDerivedPublicOrganizationLookup();
  return (organizationId) => find(organizationId)?.slug ?? null;
}

export function listMetadata({
  title,
  description,
  path,
  indexable,
}: {
  title: string;
  description: string;
  path: string;
  indexable: boolean;
}): Metadata {
  const url = `${SITE_URL}${path}`;
  return publicPageMetadata({
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: indexable, follow: true },
    openGraph: {
      images: [SITE_SHARE_IMAGE],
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
      images: [SITE_SHARE_IMAGE.url],
    },
  });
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
