import { PUBLIC_SITE_URL, publicPageUrl } from "./publicPages";
import {
  SITE_CONTACT_EMAIL,
  SITE_SAME_AS,
  SITE_STATEMENT,
} from "./siteIdentity";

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

/** The fields of a builder a Person node carries. */
export interface PersonInput {
  readonly url: string;
  readonly name: string;
  readonly description?: string | null;
  readonly image?: string | null;
  /** Profiles elsewhere the builder linked: GitHub, a site, LinkedIn. */
  readonly sameAs?: readonly (string | null)[];
}

/** A schema.org Person for a builder page; `@id` is the page URL. */
export function personJsonLd(person: PersonInput) {
  const sameAs = (person.sameAs ?? []).filter(
    (link): link is string => typeof link === "string" && link.length > 0,
  );
  return {
    "@type": "Person",
    "@id": `${person.url}#person`,
    name: person.name,
    url: person.url,
    ...(person.description ? { description: person.description } : undefined),
    ...(person.image ? { image: person.image } : undefined),
    ...(sameAs.length ? { sameAs } : undefined),
  };
}

/** The fields of a project its JSON-LD node carries. */
export interface ProjectWorkInput {
  readonly url: string;
  readonly name: string;
  readonly description?: string | null;
  readonly image?: string | null;
  /** A repository address: the node becomes SoftwareSourceCode. */
  readonly codeRepository?: string | null;
  readonly dateModified?: string | null;
  /** The builder's page URL; the work's creator is that Person node. */
  readonly creatorUrl: string;
  readonly creatorName: string;
}

/**
 * A project as SoftwareSourceCode when it has a repository, else as a
 * CreativeWork. No license is claimed: a project's license is the source's
 * to say, not ours.
 */
export function projectWorkJsonLd(work: ProjectWorkInput) {
  return {
    "@type": work.codeRepository ? "SoftwareSourceCode" : "CreativeWork",
    "@id": `${work.url}#work`,
    name: work.name,
    url: work.url,
    ...(work.description ? { description: work.description } : undefined),
    ...(work.image ? { image: work.image } : undefined),
    ...(work.codeRepository
      ? { codeRepository: work.codeRepository }
      : undefined),
    ...(work.dateModified ? { dateModified: work.dateModified } : undefined),
    creator: {
      "@type": "Person",
      "@id": `${work.creatorUrl}#person`,
      name: work.creatorName,
      url: work.creatorUrl,
    },
  };
}
