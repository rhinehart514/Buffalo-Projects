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
  "@id": "https://buffaloprojects.com/#organization",
  name: "Buffalo Projects",
  url: "https://buffaloprojects.com",
} as const;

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
