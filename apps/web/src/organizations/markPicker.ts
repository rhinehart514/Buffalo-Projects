/**
 * Which logo an organization's own homepage declares, read from its HTML by
 * `scripts/fetch-organization-marks.ts`. Pure: no requests, no files.
 *
 * Order: the logo in its schema.org Organization JSON-LD, then an
 * apple-touch-icon, then an SVG icon link, then a 192 px+ icon link; a web
 * app manifest's icons follow, read by the script from `manifestUrl`. Last,
 * the first image the page itself calls its logo, then the conventional
 * /apple-touch-icon.png. A site builder's, hiring system's or event
 * platform's default mark is never the organization's.
 */

import { z } from "zod";

export type MarkCandidateKind =
  | "jsonld-logo"
  | "apple-touch-icon"
  | "svg-icon"
  | "large-icon"
  | "manifest-icon"
  | "page-logo";

export interface MarkCandidate {
  readonly kind: MarkCandidateKind;
  readonly url: string;
  /** The larger side it declares (`sizes="180x180"`), when it declares one. */
  readonly declaredSize: number | null;
}

export interface HomepageMarks {
  readonly candidates: readonly MarkCandidate[];
  /** Tried after the manifest's icons: the page's own logo image, then the
   * conventional /apple-touch-icon.png when none is declared. */
  readonly fallbacks: readonly MarkCandidate[];
  /** The web app manifest to read for 192 px+ icons, if the page links one. */
  readonly manifestUrl: string | null;
  /** `<title>` and `og:site_name`: who the page says it is. */
  readonly identity: readonly string[];
}

/** Smallest apple-touch or manifest icon worth drawing at 64 px. */
export const MIN_ICON_SIZE = 180;
const MIN_MANIFEST_ICON_SIZE = 192;

// Default marks a site builder, hiring system or event platform serves for
// every site it hosts. Matched on the image URL, so a logo the organization
// uploaded to the same CDN under its own path still passes.
const GENERIC_ICON = [
  // Site builders
  /(?:^|\.)wix\.com\/favicon/u,
  /static\.parastorage\.com/u,
  /wixstatic\.com\/.*(?:favicon|default)/u,
  /squarespace(?:-cdn)?\.com\/universal\/default-favicon/u,
  /assets\.squarespace\.com\/universal/u,
  /\/wp-includes\/images\//u,
  /s\.w\.org\//u,
  /(?:^|\.)wordpress\.com\/(?:i\/webclip|favicon)/u,
  /cdn\.shopify\.com\/shopifycloud\//u,
  /(?:^|\.)shopify\.com\/favicon/u,
  /webflow\.com\/img\/(?:favicon|webclip)/u,
  /website-files\.com\/img\/(?:favicon|webclip)/u,
  /sites\.google\.com/u,
  /gstatic\.com\/(?:images\/branding|atari)/u,
  /godaddy|img1\.wsimg\.com\/isteam\/(?:ip\/static|stock)/u,
  // Hiring systems
  /myworkday(?:jobs|site)?\.com|workday\.com|wd\d+\.myworkdayjobs/u,
  /icims\.com/u,
  /greenhouse\.io/u,
  /lever\.co/u,
  /ashbyhq\.com/u,
  /smartrecruiters\.com/u,
  /jobvite\.com/u,
  /paylocity\.com/u,
  /(?:^|\.)adp\.com/u,
  /dayforcehcm\.com/u,
  /ultipro\.com|ukg\.com/u,
  /taleo\.net/u,
  /successfactors\.com/u,
  /phenompeople\.com/u,
  /bamboohr\.com/u,
  // Event and community platforms
  /meetup(?:static)?\.com/u,
  /eventbrite(?:\.com|cdn)/u,
  /(?:^|\.)lu\.ma|luma\.com|lumacdn\.com/u,
  /libcal\.com|springshare/u,
  /starchapter\.com/u,
  /devpost\.com/u,
];

/** A site builder's, hiring system's or event platform's own mark. */
export function isGenericPlatformIcon(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return true;
  }
  const where = `${parsed.hostname}${parsed.pathname}`.toLowerCase();
  return GENERIC_ICON.some((pattern) => pattern.test(where));
}

interface Tag {
  readonly name: string;
  readonly attributes: ReadonlyMap<string, string>;
}

const ENTITIES = new Map([
  ["amp", "&"],
  ["quot", '"'],
  ["apos", "'"],
  ["lt", "<"],
  ["gt", ">"],
  ["nbsp", " "],
]);

function decodeEntities(value: string): string {
  return value.replace(
    /&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/giu,
    (entity, decimal?: string, hex?: string, name?: string) => {
      const code = decimal
        ? Number(decimal)
        : hex
          ? Number.parseInt(hex, 16)
          : null;
      if (code !== null) {
        return code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : entity;
      }
      return ENTITIES.get(name?.toLowerCase() ?? "") ?? entity;
    },
  );
}

function tags(html: string, name: "link" | "meta"): Tag[] {
  const found: Tag[] = [];
  const tagPattern = new RegExp(`<${name}\\b([^>]*)>`, "giu");
  for (const match of html.matchAll(tagPattern)) {
    const attributes = new Map<string, string>();
    const attributePattern =
      /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gu;
    for (const attribute of (match[1] ?? "").matchAll(attributePattern)) {
      attributes.set(
        attribute[1]!.toLowerCase(),
        decodeEntities(attribute[2] ?? attribute[3] ?? attribute[4] ?? ""),
      );
    }
    found.push({ name, attributes });
  }
  return found;
}

function absolute(href: string | undefined, base: string): string | null {
  if (!href || href.startsWith("data:")) {
    return null;
  }
  try {
    const url = new URL(href.trim(), base);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/** The larger side of the largest size in `sizes="32x32 180x180"`. */
export function declaredSize(sizes: string | undefined): number | null {
  if (!sizes) {
    return null;
  }
  let largest: number | null = null;
  for (const match of sizes.matchAll(/(\d+)\s*x\s*(\d+)/giu)) {
    const side = Math.max(Number(match[1]), Number(match[2]));
    largest = largest === null ? side : Math.max(largest, side);
  }
  return largest;
}

const ORGANIZATION_TYPE =
  /(?:Organization|Corporation|CollegeOrUniversity|LocalBusiness|NGO|Hospital|BankOrCreditUnion)$/u;

const ImageValueSchema = z.union([
  z.string(),
  z
    .object({ url: z.string().optional(), contentUrl: z.string().optional() })
    .transform((image) => image.url ?? image.contentUrl),
]);

/** The parts of a JSON-LD node this reads; anything else is ignored. */
interface JsonLdNode {
  readonly types: readonly string[];
  readonly logo: string | undefined;
  readonly graph: readonly JsonLdNode[];
}

const JsonLdNodeSchema: z.ZodType<JsonLdNode> = z.lazy(() =>
  z
    .object({
      "@type": z
        .union([z.string(), z.array(z.string())])
        .optional()
        .catch(undefined),
      logo: z
        .union([ImageValueSchema, z.array(ImageValueSchema)])
        .optional()
        .catch(undefined),
      "@graph": z.array(JsonLdNodeSchema).optional().catch(undefined),
    })
    .transform((node) => ({
      types: [node["@type"] ?? []].flat(),
      logo: Array.isArray(node.logo) ? node.logo[0] : node.logo,
      graph: node["@graph"] ?? [],
    })),
);

const JsonLdBlockSchema = z.union([
  JsonLdNodeSchema,
  z.array(JsonLdNodeSchema.catch({ types: [], logo: undefined, graph: [] })),
]);

function jsonLdLogos(html: string, base: string): string[] {
  const logos: string[] = [];
  const visit = (node: JsonLdNode) => {
    if (node.types.some((type) => ORGANIZATION_TYPE.test(type))) {
      const url = absolute(node.logo, base);
      if (url) {
        logos.push(url);
      }
    }
    node.graph.forEach(visit);
  };
  const scriptPattern =
    /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/giu;
  for (const match of html.matchAll(scriptPattern)) {
    const block = parseJson(match[1] ?? "", JsonLdBlockSchema);
    // A malformed block declares nothing; the page's other tags still count.
    if (block) {
      [block].flat().forEach(visit);
    }
  }
  return logos;
}

/** JSON text read through `schema`; null when either refuses it. */
function parseJson<T>(text: string, schema: z.ZodType<T>): T | null {
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    // Not JSON at all.
    return null;
  }
}

function identity(html: string): string[] {
  const names: string[] = [];
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/iu.exec(html)?.[1];
  if (title) {
    names.push(decodeEntities(title).replace(/\s+/gu, " ").trim());
  }
  for (const meta of tags(html, "meta")) {
    const property =
      meta.attributes.get("property") ?? meta.attributes.get("name");
    if (
      property &&
      /^(?:og:site_name|og:title|application-name|apple-mobile-web-app-title)$/iu.test(
        property,
      )
    ) {
      const content = meta.attributes.get("content")?.trim();
      if (content) {
        names.push(content);
      }
    }
  }
  return names;
}

/**
 * The first <img> the page calls its logo (in its class, id, alt or file
 * name), as SVG, PNG or WebP: in practice the header's. A photo or a
 * partner's logo further down the page is never first.
 */
function firstPageLogo(html: string, pageUrl: string): string | null {
  for (const match of html.matchAll(/<img\b([^>]*)>/giu)) {
    const attributes = match[1] ?? "";
    if (!/logo/iu.test(attributes)) {
      continue;
    }
    const src =
      /\ssrc\s*=\s*["']([^"']+)["']/iu.exec(attributes)?.[1] ??
      /\sdata-src\s*=\s*["']([^"']+)["']/iu.exec(attributes)?.[1];
    const url = absolute(src ? decodeEntities(src) : undefined, pageUrl);
    if (url && /\.(?:svg|png|webp)(?:$|[?#])/iu.test(url)) {
      return url;
    }
  }
  return null;
}

/** Every mark a homepage declares, best first, platform defaults dropped. */
export function pickHomepageMarks(
  html: string,
  pageUrl: string,
): HomepageMarks {
  const candidates: MarkCandidate[] = [];
  const add = (candidate: MarkCandidate) => {
    if (
      !isGenericPlatformIcon(candidate.url) &&
      !candidates.some((each) => each.url === candidate.url)
    ) {
      candidates.push(candidate);
    }
  };

  for (const url of jsonLdLogos(html, pageUrl)) {
    // A .ico or .gif is a favicon or an animation, not a logo file.
    if (!/\.(?:gif|ico)(?:$|[?#])/iu.test(url)) {
      add({ kind: "jsonld-logo", url, declaredSize: null });
    }
  }

  const links = tags(html, "link");
  const touchIcons = links
    .filter((link) =>
      /(?:^|\s)apple-touch-icon(?:-precomposed)?(?:\s|$)/iu.test(
        link.attributes.get("rel") ?? "",
      ),
    )
    .map((link) => ({
      url: absolute(link.attributes.get("href"), pageUrl),
      size: declaredSize(link.attributes.get("sizes")),
    }))
    .filter((icon) => icon.size === null || icon.size >= MIN_ICON_SIZE)
    .sort((a, b) => (b.size ?? MIN_ICON_SIZE) - (a.size ?? MIN_ICON_SIZE));
  for (const icon of touchIcons) {
    if (icon.url) {
      add({ kind: "apple-touch-icon", url: icon.url, declaredSize: icon.size });
    }
  }

  for (const link of links) {
    const rel = link.attributes.get("rel") ?? "";
    const href = absolute(link.attributes.get("href"), pageUrl);
    if (
      href &&
      // A mask-icon is a one-color Safari pinned-tab silhouette, not the logo.
      /(?:^|\s)icon(?:\s|$)/iu.test(rel) &&
      !/mask-icon/iu.test(rel) &&
      (/svg/iu.test(link.attributes.get("type") ?? "") ||
        /\.svg(?:$|[?#])/iu.test(href))
    ) {
      add({ kind: "svg-icon", url: href, declaredSize: null });
    }
  }

  for (const link of links) {
    const rel = link.attributes.get("rel") ?? "";
    const href = absolute(link.attributes.get("href"), pageUrl);
    const size = declaredSize(link.attributes.get("sizes"));
    if (
      href &&
      /(?:^|\s)icon(?:\s|$)/iu.test(rel) &&
      size !== null &&
      size >= MIN_MANIFEST_ICON_SIZE
    ) {
      add({ kind: "large-icon", url: href, declaredSize: size });
    }
  }

  const manifest = links.find((link) =>
    /(?:^|\s)manifest(?:\s|$)/iu.test(link.attributes.get("rel") ?? ""),
  );
  const manifestUrl = absolute(manifest?.attributes.get("href"), pageUrl);

  const pageLogo = firstPageLogo(html, pageUrl);
  const fallbacks: MarkCandidate[] = [];
  if (pageLogo && !isGenericPlatformIcon(pageLogo)) {
    fallbacks.push({ kind: "page-logo", url: pageLogo, declaredSize: null });
  }
  // An icon link that names no size may still be large; the script measures
  // it and refuses anything under 64 px.
  for (const link of links) {
    const href = absolute(link.attributes.get("href"), pageUrl);
    if (
      href &&
      /(?:^|\s)icon(?:\s|$)/iu.test(link.attributes.get("rel") ?? "") &&
      declaredSize(link.attributes.get("sizes")) === null &&
      /\.(?:png|webp)(?:$|[?#])/iu.test(href) &&
      !isGenericPlatformIcon(href) &&
      !candidates.some((each) => each.url === href)
    ) {
      fallbacks.push({ kind: "large-icon", url: href, declaredSize: null });
    }
  }
  if (!candidates.some((each) => each.kind === "apple-touch-icon")) {
    const conventional = absolute("/apple-touch-icon.png", pageUrl);
    if (conventional) {
      fallbacks.push({
        kind: "apple-touch-icon",
        url: conventional,
        declaredSize: null,
      });
    }
  }

  return {
    candidates,
    fallbacks,
    manifestUrl:
      manifestUrl && !isGenericPlatformIcon(manifestUrl) ? manifestUrl : null,
    identity: identity(html),
  };
}

const ManifestSchema = z.object({
  icons: z
    .array(
      z
        .object({ src: z.string(), sizes: z.string().optional() })
        .nullable()
        .catch(null),
    )
    .catch([]),
});

/** A web app manifest's 192 px+ icons, largest first, from its JSON text. */
export function pickManifestIcons(
  manifestText: string,
  manifestUrl: string,
): MarkCandidate[] {
  const manifest = parseJson(manifestText, ManifestSchema);
  return (manifest?.icons ?? [])
    .flatMap((icon) => {
      const url = icon ? absolute(icon.src, manifestUrl) : null;
      const size = declaredSize(icon?.sizes);
      return url &&
        size !== null &&
        size >= MIN_MANIFEST_ICON_SIZE &&
        !isGenericPlatformIcon(url)
        ? [{ kind: "manifest-icon" as const, url, declaredSize: size }]
        : [];
    })
    .sort((a, b) => (b.declaredSize ?? 0) - (a.declaredSize ?? 0));
}

const GENERIC_WORDS = new Set([
  "the",
  "and",
  "of",
  "inc",
  "llc",
  "co",
  "corp",
  "corporation",
  "company",
  "group",
  "new",
  "york",
  "ny",
  "wny",
  "western",
  "buffalo",
  "niagara",
  "erie",
  "county",
  "university",
  "college",
  "center",
  "centre",
  "state",
  "suny",
  "at",
  "for",
  "formerly",
  "business",
  "small",
  "community",
  "services",
  "service",
  "network",
  "partners",
  "health",
  "school",
  "public",
]);

function words(value: string): string[] {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll("&", " ")
    .split(/[^a-z0-9]+/u)
    .filter(Boolean);
}

/**
 * True when the page says it is this organization: its first distinctive
 * word, or half its distinctive words, in the page's title or site name; or
 * the site's host spelling its name or initials. "Erie County Medical Center
 * (ECMC)" matches ecmc.edu; "Moog" matches a page titled "Moog Inc."; the
 * SBA's page is not "Women's Business Center at Canisius" for saying
 * "Business"; "Buffalo Game Space" is not a page titled only "Buffalo".
 */
export function pageIsOrganization(
  organization: string,
  pageIdentity: readonly string[],
  host: string,
): boolean {
  const all = words(organization);
  const distinctive = [
    ...new Set(
      all.filter((word) => word.length >= 3 && !GENERIC_WORDS.has(word)),
    ),
  ];
  const said = new Set(pageIdentity.flatMap(words));
  // A name made only of common words ("Erie County") must appear whole.
  const phrase = all.join(" ");
  if (
    phrase &&
    pageIdentity.some((name) =>
      ` ${words(name).join(" ")} `.includes(` ${phrase} `),
    )
  ) {
    return true;
  }
  const matched = distinctive.filter((word) => said.has(word));
  if (
    distinctive.length > 0 &&
    (said.has(distinctive[0]!) || matched.length * 2 >= distinctive.length)
  ) {
    return true;
  }
  // The registered name, not a subdomain: daemen.isolvedhire.com is
  // isolvedhire's, calendar.buffalo.edu is buffalo.edu's.
  const labels = host.toLowerCase().split(".");
  const second = labels.at(-2) ?? "";
  const registered =
    labels.length > 2 &&
    ["co", "com", "org", "gov", "edu", "ny"].includes(second)
      ? (labels.at(-3) ?? "")
      : second;
  const label = registered.replace(/[^a-z0-9]/gu, "");
  if (label.length < 3 || GENERIC_WORDS.has(label)) {
    return false;
  }
  const compact = all.join("");
  // Initials of any run of two or more words: "SUNY Erie Community College"
  // is ecc.edu, "Erie County Medical Center (ECMC)" ecmc.edu.
  const initialed = all.filter(
    (word) => !["the", "and", "of", "at", "for"].includes(word),
  );
  const initials = new Set<string>();
  for (let start = 0; start < initialed.length; start += 1) {
    for (let end = start + 2; end <= initialed.length; end += 1) {
      initials.add(
        initialed
          .slice(start, end)
          .map((word) => word[0])
          .join(""),
      );
    }
  }
  return (
    label === compact ||
    initials.has(label) ||
    distinctive.includes(label) ||
    (label.length >= 5 && compact.startsWith(label))
  );
}
