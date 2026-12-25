import { publicPageUrl } from "./publicPages";
import {
  SITE_CONTACT_EMAIL,
  SITE_SAME_AS,
  SITE_STATEMENT,
} from "./siteIdentity";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

/**
 * Serialize structured data for an inline JSON-LD script.
 *
 * JSON alone does not protect a script element: an owner-controlled
 * `</script>` can end the element before the browser parses the JSON. Escaping
 * HTML-significant characters keeps the payload valid JSON while preventing
 * it from changing the surrounding document.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

export interface BreadcrumbStep {
  readonly name: string;
  readonly url: string;
}

/** A schema.org BreadcrumbList from the site root down to the current page. */
export function breadcrumbList(steps: readonly BreadcrumbStep[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: steps.map((step, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: step.name,
      item: step.url,
    })),
  };
}

/**
 * Buffalo Projects as a creator or publisher. Carries its name inline because
 * Google reads each page alone; the full node lives on the home page.
 */
export const BUFFALO_PROJECTS_ORGANIZATION = {
  "@type": "Organization",
  "@id": publicPageUrl("/#organization"),
  name: "Buffalo Projects",
  url: PUBLIC_SITE_URL,
  logo: {
    "@type": "ImageObject",
    url: publicPageUrl("/brand/buffalo-projects-rocket.svg"),
  },
  description: SITE_STATEMENT,
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer support",
    email: SITE_CONTACT_EMAIL,
  },
  sameAs: SITE_SAME_AS,
} as const;

/** The open jobs data license (CC BY 4.0), for Dataset nodes built from it. */
export const JOBS_DATA_LICENSE_URL =
  "https://creativecommons.org/licenses/by/4.0/";

/** The events index is published under the same CC BY 4.0 license. */
export const EVENTS_DATA_LICENSE_URL = JOBS_DATA_LICENSE_URL;

/** Where the published jobs and events indexes are collected. */
export const WESTERN_NEW_YORK = {
  "@type": "Place",
  name: "Buffalo and Western New York",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Buffalo",
    addressRegion: "NY",
    addressCountry: "US",
  },
} as const;

export interface CollectionEntry {
  readonly name: string;
  /** Absolute URL, or a site path such as "/reports/x". */
  readonly url: string;
}

/** A schema.org CollectionPage listing what the page links to, in page order. */
export function collectionPageJsonLd(page: {
  readonly url: string;
  readonly name: string;
  readonly description: string;
  readonly entries: readonly CollectionEntry[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${page.url}#webpage`,
    url: page.url,
    name: page.name,
    description: page.description,
    inLanguage: "en-US",
    isPartOf: { "@id": publicPageUrl("/#website") },
    publisher: BUFFALO_PROJECTS_ORGANIZATION,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: page.entries.length,
      itemListElement: page.entries.slice(0, 100).map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: entry.name,
        url: new URL(entry.url, PUBLIC_SITE_URL).href,
      })),
    },
  };
}

/** A schema.org WebPage for a page that is neither a list nor an article. */
export function webPageJsonLd(page: {
  readonly url: string;
  readonly name: string;
  readonly description: string;
  readonly dateModified?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${page.url}#webpage`,
    url: page.url,
    name: page.name,
    description: page.description,
    inLanguage: "en-US",
    isPartOf: { "@id": publicPageUrl("/#website") },
    publisher: BUFFALO_PROJECTS_ORGANIZATION,
    ...(page.dateModified ? { dateModified: page.dateModified } : undefined),
  };
}
