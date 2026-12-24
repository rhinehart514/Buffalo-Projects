import "server-only";

// Everything people make that isn't a GitHub repository, read from what its
// own service shows in public: a YouTube channel, a newsletter or podcast
// feed, a Shopify store, an npm, PyPI or Hugging Face package, a Luma or
// Meetup page of events hosted, a Kickstarter campaign. No account, no key.
//
// Every event and line is the service's own answer with the address it came
// from. Every request asks the host's robots.txt first, as job sources do: a
// page its rules keep from automated readers isn't read, and says so. A
// service that refuses automated reads outright (Etsy, Eventbrite, Indiegogo)
// is recognized only to say so at paste; we never get around a refusal, and
// nothing is guessed in its place.
//
// A pasted address proves nothing about who runs it, so a source here holds
// its address only once its own page shows the code its project was given
// (`proofText`), in the description, bio or README its owner controls.

import type { EventInput, SourceKind } from "@buffalo/schema";
import { z } from "zod";

import type { FactLine } from "../contracts";
import { OUTSIDE_KINDS, sha256 } from "../core";

import { decodeHtmlEntities } from "@/lib/htmlEntities";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";
import { fetchPublic } from "@/lib/http/publicFetch";
import { readRemoteResponseText } from "@/lib/http/responseBody";
import { defaultRobotsGuard, type RobotsGuard } from "@/lib/http/robots";
import { DAY_MS } from "@/time/duration";

const USER_AGENT =
  "BuffaloProjectsRead/1.0 (+https://buffaloprojects.com/check)";
const FETCH_TIMEOUT_MS = 8_000;
const MAX_BYTES = 4_000_000;
/** npm's document for a busy package holds every version ever: allow more. */
const REGISTRY_BYTES = 40_000_000;

/** The kinds of source only this module reads. */
export const PUBLIC_KINDS: readonly SourceKind[] = OUTSIDE_KINDS;

/** How a recognized address is read; null when its service refuses automated reads (refused at paste). */
export type PublicReader =
  | "youtube"
  | "feed"
  | "podcast"
  | "shopify"
  | "npm"
  | "pypi"
  | "huggingface"
  | "luma"
  | "meetup"
  | "kickstarter";

/** A pasted address, recognized as one service's public page. */
export interface PublicSource {
  readonly kind: SourceKind;
  readonly reader: PublicReader | null;
  /** The service, in people's words: "YouTube", "Shopify". */
  readonly service: string;
  /** The address kept on the source, in one form so the same thing is one source. */
  readonly ref: string;
  readonly label: string;
}

export type Fetcher = (
  url: string,
  init: RequestInit,
) => Promise<Response | null>;

export interface PublicReadDeps {
  /** Tests pass their own; by default every hop is checked public first. */
  readonly fetcher?: Fetcher;
  readonly now?: Date;
  /** Read back to here (twelve weeks on a first read). */
  readonly since?: Date;
  /** Asked before every request; robots.txt is read through the same fetcher by default. */
  readonly robots?: RobotsGuard;
}

/** One number the service shows, recorded as a measure when it changes. */
export interface PublicMeasure {
  readonly key: string;
  readonly name: string;
  readonly value: number;
  readonly title: string;
}

/** What one read of a public source found. */
export interface PublicRead {
  readonly name: string | null;
  readonly description: string | null;
  readonly events: readonly EventInput[];
  readonly lines: readonly FactLine[];
  readonly measures: readonly PublicMeasure[];
  /** The host's rules for automated readers kept a page from being read; its one line says which. */
  readonly refused?: boolean;
}

/** A host's robots.txt keeps a page from automated readers, or couldn't be read. */
export class ReadRefused extends Error {
  constructor(readonly line: FactLine) {
    super(line.text);
    this.name = "ReadRefused";
  }
}

const lower = (value: string) => value.toLowerCase();

function hostOf(url: URL): string {
  return lower(url.hostname).replace(/^(?:www|m)\./u, "");
}

function segments(url: URL): string[] {
  return url.pathname.split("/").filter(Boolean);
}

/** Hosts where an address alone says what the app was built or hosted with. */
const HOSTED_ON: readonly (readonly [string, string])[] = [
  ["lovable.app", "Lovable"],
  ["vercel.app", "Vercel"],
  ["netlify.app", "Netlify"],
  ["replit.app", "Replit"],
  ["repl.co", "Replit"],
  ["framer.website", "Framer"],
  ["framer.app", "Framer"],
  ["framer.ai", "Framer"],
  ["webflow.io", "Webflow"],
  ["bubbleapps.io", "Bubble"],
  ["glide.page", "Glide"],
  ["glideapp.io", "Glide"],
  ["softr.app", "Softr"],
  ["carrd.co", "Carrd"],
  ["wixsite.com", "Wix"],
  ["squarespace.com", "Squarespace"],
  ["github.io", "GitHub Pages"],
  ["pages.dev", "Cloudflare Pages"],
  ["web.app", "Firebase Hosting"],
  ["firebaseapp.com", "Firebase Hosting"],
  ["onrender.com", "Render"],
  ["fly.dev", "Fly.io"],
  ["up.railway.app", "Railway"],
  ["herokuapp.com", "Heroku"],
  ["myshopify.com", "Shopify"],
];

/** What a site's own address says it is hosted on: "Lovable" for x.lovable.app. */
export function hostedOn(url: URL): string | null {
  const host = hostOf(url);
  const found = HOSTED_ON.find(
    ([suffix]) => host === suffix || host.endsWith(`.${suffix}`),
  );
  // The bare service domain is the service's own site, not something hosted on it.
  return found && host !== found[0] ? found[1] : null;
}

const FEED_PATH =
  /(?:\/(?:feed|rss|atom)(?:\.xml)?\/?|\.rss|\/rss\.xml|\/atom\.xml|\/feed\.xml|\/index\.xml)$/iu;
const LUMA_HOSTS = new Set(["lu.ma", "luma.com"]);
const LUMA_RESERVED = new Set([
  "discover",
  "home",
  "signin",
  "create",
  "calendar",
  "settings",
  "pricing",
  "explore",
]);

/**
 * Which service a pasted address belongs to, from the address alone. Null
 * for anything else, which stays a site (GitHub is read elsewhere).
 */
export function recognizePublic(url: URL): PublicSource | null {
  const host = hostOf(url);
  const parts = segments(url);
  const first = parts[0] ?? "";

  if (host === "youtube.com") {
    if (/^@[\w.-]{2,}$/u.test(first)) {
      return channel(
        "youtube",
        "YouTube",
        `https://www.youtube.com/${first}`,
        first,
      );
    }
    if (["channel", "c", "user"].includes(first) && parts[1]) {
      return channel(
        "youtube",
        "YouTube",
        `https://www.youtube.com/${first}/${parts[1]}`,
        parts[1],
      );
    }
    return null;
  }
  if (host.endsWith(".substack.com") && host !== "substack.com") {
    return channel("feed", "Substack", `https://${host}`, host.split(".")[0]!);
  }
  if (host === "medium.com" && /^@[\w.-]{2,}$/u.test(first)) {
    return channel("feed", "Medium", `https://medium.com/${first}`, first);
  }
  if (host === "podcasts.apple.com") {
    const id = /\/id(\d{4,})/u.exec(url.pathname)?.[1];
    return id
      ? channel(
          "podcast",
          "Apple Podcasts",
          `https://podcasts.apple.com/podcast/id${id}`,
          `Podcast ${id}`,
        )
      : null;
  }
  if (host === "npmjs.com" && first === "package" && parts[1]) {
    const name =
      parts[1].startsWith("@") && parts[2]
        ? `${parts[1]}/${parts[2]}`
        : parts[1];
    return pkg(
      "npm",
      "npm",
      `https://www.npmjs.com/package/${lower(name)}`,
      lower(name),
    );
  }
  if (host === "pypi.org" && first === "project" && parts[1]) {
    const name = lower(parts[1]);
    return pkg("pypi", "PyPI", `https://pypi.org/project/${name}`, name);
  }
  if (host === "huggingface.co" && parts.length >= 2) {
    const typed = first === "spaces" || first === "datasets";
    const owner = typed ? parts[1] : first;
    const name = typed ? parts[2] : parts[1];
    if (
      owner &&
      name &&
      !["docs", "blog", "models", "settings", "join", "login"].includes(owner)
    ) {
      const prefix = typed ? `${first}/` : "";
      return pkg(
        "huggingface",
        "Hugging Face",
        `https://huggingface.co/${prefix}${owner}/${name}`,
        `${owner}/${name}`,
      );
    }
    return null;
  }
  if (host.endsWith(".myshopify.com")) {
    return {
      kind: "store",
      reader: "shopify",
      service: "Shopify",
      ref: `https://${host}`,
      label: host.split(".")[0]!,
    };
  }
  if (
    LUMA_HOSTS.has(host) &&
    /^[\w-]{3,}$/u.test(first) &&
    !LUMA_RESERVED.has(lower(first))
  ) {
    return events("luma", "Luma", `https://luma.com/${first}`, first);
  }
  if (
    host === "meetup.com" &&
    /^[\w-]{3,}$/u.test(first) &&
    !["find", "topics", "cities", "lp", "apps", "home"].includes(lower(first))
  ) {
    return events(
      "meetup",
      "Meetup",
      `https://www.meetup.com/${lower(first)}/`,
      first,
    );
  }
  if (host === "eventbrite.com" && first === "o" && parts[1]) {
    return events(
      null,
      "Eventbrite",
      `https://www.eventbrite.com/o/${lower(parts[1])}`,
      words(parts[1].replace(/-\d+$/u, "")),
    );
  }
  if (
    host === "kickstarter.com" &&
    first === "projects" &&
    parts[1] &&
    parts[2]
  ) {
    return {
      kind: "campaign",
      reader: "kickstarter",
      service: "Kickstarter",
      ref: `https://www.kickstarter.com/projects/${lower(parts[1])}/${lower(parts[2])}`,
      label: words(parts[2]),
    };
  }
  if (host === "indiegogo.com" && first === "projects" && parts[1]) {
    return {
      kind: "campaign",
      reader: null,
      service: "Indiegogo",
      ref: `https://www.indiegogo.com/projects/${lower(parts[1])}`,
      label: words(parts[1]),
    };
  }
  if (host === "etsy.com" && first === "shop" && parts[1]) {
    return {
      kind: "store",
      reader: null,
      service: "Etsy",
      ref: `https://www.etsy.com/shop/${parts[1]}`,
      label: parts[1],
    };
  }
  if (FEED_PATH.test(url.pathname)) {
    return channel("feed", "its feed", url.href.split("#")[0]!, host);
  }
  return null;
}

/**
 * The plain line a paste gets when its service refuses automated reads
 * outright (Etsy, Eventbrite, Indiegogo): it is never attached, since it
 * could never be read or confirmed. Null for anything a reader reads.
 */
export function refusedAtPaste(known: PublicSource | null): string | null {
  return known && known.reader === null
    ? `${known.service} doesn’t allow automated readers, so Buffalo Projects can’t read it. Paste your own site for it instead.`
    : null;
}

function channel(
  reader: PublicReader,
  service: string,
  ref: string,
  label: string,
): PublicSource {
  return { kind: "channel", reader, service, ref, label };
}
function pkg(
  reader: PublicReader,
  service: string,
  ref: string,
  label: string,
): PublicSource {
  return { kind: "package", reader, service, ref, label };
}
function events(
  reader: PublicReader | null,
  service: string,
  ref: string,
  label: string,
): PublicSource {
  return { kind: "events", reader, service, ref, label };
}

/** "exploding-kittens" → "Exploding kittens". */
function words(slug: string): string {
  const text = slug.replace(/[-_]+/gu, " ").trim();
  return text ? text[0]!.toUpperCase() + text.slice(1) : slug;
}

function clip(value: string, max = 280): string {
  const trimmed = value.replace(/\s+/gu, " ").trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

const plural = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** An ISO time from what a service wrote, or null when it isn't a time. */
function isoOf(value: string | null | undefined): string | null {
  const ms = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/** An ISO time from seconds since 1970, as Kickstarter writes them. */
function isoOfSeconds(seconds: number | null | undefined): string | null {
  return seconds === null || seconds === undefined || !Number.isFinite(seconds)
    ? null
    : new Date(seconds * 1000).toISOString();
}

function within(at: string | null, since: Date, now: Date): at is string {
  if (!at) {
    return false;
  }
  const ms = Date.parse(at);
  return ms >= since.getTime() && ms <= now.getTime();
}

// ---------------------------------------------------------------- fetching

/** robots.txt read through the public-address-only fetch, as every page here is. */
const pinnedRobotsFetcher: CollectorFetcher = async (url, init) => {
  const response = await fetchPublic(url, init ?? {});
  if (!response) {
    throw new Error("not a public address, or no answer");
  }
  return response;
};
/** One robots.txt reader per test fetcher, so each keeps its own cache. */
const robotsFetchers = new WeakMap<Fetcher, CollectorFetcher>();

function robotsFor(deps: PublicReadDeps): RobotsGuard {
  if (deps.robots) {
    return deps.robots;
  }
  const { fetcher } = deps;
  if (!fetcher) {
    return defaultRobotsGuard(pinnedRobotsFetcher);
  }
  let wrapped = robotsFetchers.get(fetcher);
  if (!wrapped) {
    wrapped = async (url, init) => {
      const response = await fetcher(url, init ?? {});
      if (!response) {
        throw new Error("no answer");
      }
      return response;
    };
    robotsFetchers.set(fetcher, wrapped);
  }
  return defaultRobotsGuard(wrapped);
}

/**
 * One page, asked of its host's robots.txt first, and read only up to
 * `maxBytes`: a longer body is cut off as it streams and nothing is kept.
 * Throws `ReadRefused` when the host's rules keep it from automated readers.
 */
async function get(
  url: string,
  deps: PublicReadDeps,
  accept = "application/json",
  maxBytes = MAX_BYTES,
): Promise<string | null> {
  const verdict = await robotsFor(deps).check(url, USER_AGENT);
  if (!verdict.allowed) {
    const target = new URL(url);
    throw new ReadRefused({
      name: "not read",
      text:
        verdict.reason === "disallowed"
          ? `Not read: ${target.hostname}'s rules for automated readers don't allow ${target.pathname}`
          : `Not read: ${target.hostname}'s rules for automated readers couldn't be read`,
      source: verdict.robotsUrl,
    });
  }
  const fetcher: Fetcher =
    deps.fetcher ?? ((target, init) => fetchPublic(target, init));
  const response = await fetcher(url, {
    headers: { "User-Agent": USER_AGENT, Accept: accept },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) {
    await response?.body?.cancel().catch(() => undefined);
    return null;
  }
  return readRemoteResponseText(response, maxBytes);
}

/** Text parsed as JSON in the shape asked for, or null when it isn't that shape. */
function parsedAs<T extends z.ZodType>(
  text: string | null,
  schema: T,
): z.infer<T> | null {
  if (text === null) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  const result = schema.safeParse(parsed);
  return result.success ? result.data : null;
}

async function getJson<T extends z.ZodType>(
  url: string,
  deps: PublicReadDeps,
  schema: T,
  maxBytes = MAX_BYTES,
): Promise<z.infer<T> | null> {
  return parsedAs(await get(url, deps, "application/json", maxBytes), schema);
}

/** The JSON a Next.js page carries for itself, in the shape asked for. */
function nextData<T extends z.ZodType>(
  html: string | null,
  schema: T,
): z.infer<T> | null {
  const found = html
    ? /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/u.exec(html)
    : null;
  return parsedAs(found?.[1] ?? null, schema);
}

/** A service's words: trimmed, and null when missing, empty or not words. */
const field = z
  .string()
  .transform((value) => value.trim() || null)
  .nullish()
  .transform((value) => value ?? null)
  .catch(null);
/** A service's number, null when missing or not a number. */
const count = z.coerce.number().nullish().catch(null);

// ---------------------------------------------------------------- feeds

export interface FeedItem {
  readonly id: string;
  readonly title: string;
  readonly link: string | null;
  readonly at: string | null;
}

function tag(block: string, name: string): string | null {
  const found = new RegExp(
    `<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`,
    "iu",
  ).exec(block);
  if (!found) {
    return null;
  }
  const raw = found[1]!.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/u, "$1");
  return (
    decodeHtmlEntities(raw.replace(/<[^>]+>/gu, " "))
      .replace(/\s+/gu, " ")
      .trim() || null
  );
}

function atomLink(block: string): string | null {
  const links = [...block.matchAll(/<link\b([^>]*)\/?>/giu)].map((m) => m[1]!);
  const pick =
    links.find((attrs) => /rel=["']alternate["']/iu.test(attrs)) ??
    links.find((attrs) => !/rel=/iu.test(attrs)) ??
    links[0];
  const href = pick ? /href=["']([^"']+)["']/iu.exec(pick)?.[1] : null;
  return href ? decodeHtmlEntities(href) : null;
}

/** An RSS or Atom feed's name and items, newest first as the feed lists them. */
export function parseFeed(xml: string): {
  name: string | null;
  items: FeedItem[];
} {
  const head = xml.split(/<(?:item|entry)\b/iu)[0] ?? "";
  const name = tag(head, "title");
  const blocks = [
    ...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/giu),
  ].map((m) => m[2]!);
  const items: FeedItem[] = [];
  for (const block of blocks) {
    const title = tag(block, "title");
    const link = tag(block, "link") ?? atomLink(block);
    const at = isoOf(
      tag(block, "pubDate") ??
        tag(block, "published") ??
        tag(block, "updated") ??
        tag(block, "dc:date"),
    );
    const id = tag(block, "guid") ?? tag(block, "id") ?? link ?? title;
    if (title && id) {
      items.push({
        id,
        title,
        link: link && /^https?:\/\//iu.test(link) ? link : null,
        at,
      });
    }
  }
  return { name, items };
}

const NOUN = {
  youtube: ["Video", "video", "videos"],
  podcast: ["Episode", "episode", "episodes"],
  feed: ["Post", "post", "posts"],
} as const satisfies Readonly<
  Record<"youtube" | "podcast" | "feed", readonly string[]>
>;

function feedRead(
  reader: "youtube" | "podcast" | "feed",
  source: { id: string; url: string },
  feedUrl: string,
  name: string | null,
  items: readonly FeedItem[],
  deps: Required<Pick<PublicReadDeps, "now" | "since">>,
  extra: readonly FactLine[] = [],
): PublicRead {
  const [verb, one, many] = NOUN[reader];
  const inWindow = items.filter((item) =>
    within(item.at, deps.since, deps.now),
  );
  const events: EventInput[] = inWindow.map((item) => ({
    clientId: `item:${sha256(item.id).slice(0, 32)}`,
    kind: "release",
    title: clip(`${verb}: ${item.title}`),
    at: item.at!,
    sourceId: source.id,
    url: item.link ?? source.url,
  }));
  const dated = items.filter((item) => item.at);
  const latest = dated[0];
  const lines: FactLine[] = [...extra];
  if (latest) {
    lines.push({
      name: "latest",
      text: clip(
        `Latest ${one}: ${latest.title}, ${latest.at!.slice(0, 10)}`,
        400,
      ),
      source: latest.link ?? feedUrl,
    });
  }
  lines.push({
    name: "published",
    text:
      dated.length === items.length &&
      items.length > 0 &&
      inWindow.length === items.length
        ? `${plural(inWindow.length, one, many)} in the last twelve weeks (the feed lists its latest ${items.length})`
        : `${plural(inWindow.length, one, many)} in the last twelve weeks, per its feed`,
    source: feedUrl,
  });
  return { name, description: null, events, lines, measures: [] };
}

async function readFeed(
  source: { id: string; url: string },
  feedUrl: string,
  reader: "youtube" | "podcast" | "feed",
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
  extra: readonly FactLine[] = [],
): Promise<PublicRead | null> {
  const xml = await get(
    feedUrl,
    deps,
    "application/rss+xml, application/atom+xml, application/xml, text/xml",
  );
  if (!xml || !/<(?:rss|feed|rdf:RDF)\b/iu.test(xml)) {
    return null;
  }
  const { name, items } = parseFeed(xml);
  return feedRead(reader, source, feedUrl, name, items, deps, extra);
}

async function readYouTube(
  source: { id: string; url: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const direct = /\/channel\/(UC[\w-]{20,})/u.exec(source.url)?.[1];
  let channelId = direct ?? null;
  if (!channelId) {
    const html = await get(source.url, deps, "text/html");
    channelId =
      (html &&
        (/"externalId":"(UC[\w-]{20,})"/u.exec(html)?.[1] ??
          /channel_id=(UC[\w-]{20,})/u.exec(html)?.[1])) ||
      null;
  }
  if (!channelId) {
    return null;
  }
  return readFeed(
    source,
    `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
    "youtube",
    deps,
  );
}

const lookupSchema = z.object({
  results: z
    .array(z.object({ feedUrl: field, collectionName: field }))
    .default([]),
});

async function readPodcast(
  source: { id: string; url: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const id = /\/id(\d{4,})/u.exec(source.url)?.[1];
  const show = id
    ? (
        await getJson(
          `https://itunes.apple.com/lookup?id=${id}&entity=podcast`,
          deps,
          lookupSchema,
        )
      )?.results[0]
    : undefined;
  if (!show?.feedUrl) {
    return null;
  }
  const read = await readFeed(source, show.feedUrl, "podcast", deps);
  return read && show.collectionName
    ? { ...read, name: show.collectionName }
    : read;
}

function feedUrlOf(url: string): string {
  const parsed = new URL(url);
  if (hostOf(parsed).endsWith(".substack.com")) {
    return `${parsed.origin}/feed`;
  }
  if (hostOf(parsed) === "medium.com") {
    return `https://medium.com/feed/${segments(parsed)[0]}`;
  }
  return url;
}

// ---------------------------------------------------------------- stores

const productsSchema = z.object({
  products: z.array(
    z.object({
      id: z.union([z.number(), z.string()]).nullish(),
      title: field,
      handle: field,
      created_at: field,
      published_at: field,
    }),
  ),
});

/** Whether an address is a Shopify store: it answers Shopify's own public product list. */
export async function isShopifyStore(
  url: URL,
  deps: PublicReadDeps = {},
): Promise<boolean> {
  try {
    return (
      (await getJson(
        `${url.origin}/products.json?limit=1`,
        deps,
        productsSchema,
      )) !== null
    );
  } catch (error) {
    // A site whose rules keep automated readers out is never asked.
    if (error instanceof ReadRefused) {
      return false;
    }
    throw error;
  }
}

/**
 * What a pasted address is: a service recognized from the address, else a
 * Shopify store on its own domain (one request asks), else null: a site.
 */
export async function classifyAddress(
  url: URL,
  deps: PublicReadDeps = {},
): Promise<PublicSource | null> {
  const known = recognizePublic(url);
  if (known) {
    return known;
  }
  const host = hostedOn(url);
  if (host && host !== "Shopify") {
    return null;
  }
  return (await isShopifyStore(url, deps))
    ? {
        kind: "store",
        reader: "shopify",
        service: "Shopify",
        ref: url.origin,
        label: hostOf(url),
      }
    : null;
}

async function readShopify(
  source: { id: string; url: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const origin = new URL(source.url).origin;
  const listUrl = `${origin}/products.json?limit=250`;
  const body = await getJson(listUrl, deps, productsSchema);
  if (!body) {
    return null;
  }
  const events: EventInput[] = [];
  for (const product of body.products) {
    // When it was made: a store's publish time resets whenever it republishes.
    const at = isoOf(product.created_at ?? product.published_at);
    if (product.title && within(at, deps.since, deps.now)) {
      events.push({
        clientId: `listed:${product.id ?? product.handle ?? product.title}`,
        kind: "release",
        title: clip(`Listed: ${product.title}`),
        at,
        sourceId: source.id,
        url: product.handle
          ? `${origin}/products/${product.handle}`
          : source.url,
      });
    }
  }
  const total = body.products.length;
  const full = total >= 250;
  return {
    name: null,
    description: null,
    events,
    lines: [
      {
        name: "products",
        text: full
          ? `${total} or more products listed, per the store`
          : `${plural(total, "product", "products")} listed, per the store`,
        source: listUrl,
      },
      {
        name: "listed",
        text: `${plural(events.length, "product", "products")} added in the last twelve weeks`,
        source: listUrl,
      },
    ],
    measures: full
      ? []
      : [
          {
            key: "products",
            name: "Products listed",
            value: total,
            title: `${plural(total, "product", "products")} listed`,
          },
        ],
  };
}

// ---------------------------------------------------------------- packages

const npmSchema = z.object({
  name: z.string().min(1),
  description: field,
  time: z.record(z.string(), z.string()).default({}),
});
const npmDownloadsSchema = z.object({ downloads: z.number() });

async function readNpm(
  source: { id: string; url: string; label: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const name = source.url.replace(/^https:\/\/www\.npmjs\.com\/package\//u, "");
  const body = await getJson(
    `https://registry.npmjs.org/${name.replace("/", "%2F")}`,
    deps,
    npmSchema,
    REGISTRY_BYTES,
  );
  if (!body) {
    return null;
  }
  const versions = Object.entries(body.time)
    .filter(([version]) => version !== "created" && version !== "modified")
    .map(([version, at]) => ({ version, at: isoOf(at) }))
    .filter((v): v is { version: string; at: string } => v.at !== null)
    .sort((a, b) => b.at.localeCompare(a.at));
  const downloads =
    (
      await getJson(
        `https://api.npmjs.org/downloads/point/last-week/${name}`,
        deps,
        npmDownloadsSchema,
      )
    )?.downloads ?? null;
  return packageRead(source, name, body.description, versions, deps, {
    page: source.url,
    version: (v) => `${source.url}/v/${encodeURIComponent(v)}`,
    downloads:
      downloads === null
        ? null
        : {
            key: "downloadsWeek",
            name: "Downloads last week",
            value: downloads,
            title: `${plural(downloads, "download", "downloads")} on npm last week`,
          },
  });
}

/**
 * PyPI's JSON API is closed to automated readers by its robots.txt; its
 * release feed (the latest 40) and the project page are open.
 */
async function readPypi(
  source: { id: string; url: string; label: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const name = source.url.replace(/^https:\/\/pypi\.org\/project\//u, "");
  const xml = await get(
    `https://pypi.org/rss/project/${name}/releases.xml`,
    deps,
    "application/rss+xml, application/xml, text/xml",
  );
  if (!xml || !/<rss\b/iu.test(xml)) {
    return null;
  }
  const { items } = parseFeed(xml);
  const versions = items
    .filter((item): item is FeedItem & { at: string } => item.at !== null)
    .map((item) => ({ version: item.title, at: item.at }))
    .sort((a, b) => b.at.localeCompare(a.at));
  // Each item carries the summary as it was at that release; the newest is now.
  const summary =
    tag(
      /<item\b[^>]*>([\s\S]*?)<\/item>/iu.exec(xml)?.[1] ?? "",
      "description",
    ) ?? null;
  return packageRead(source, name, summary, versions, deps, {
    page: source.url,
    version: (v) => `${source.url}/${encodeURIComponent(v)}/`,
    downloads: null,
  });
}

function packageRead(
  source: { id: string; url: string },
  name: string,
  description: string | null,
  versions: readonly { version: string; at: string }[],
  deps: Required<Pick<PublicReadDeps, "now" | "since">>,
  extra: {
    page: string;
    version: (version: string) => string;
    downloads: PublicMeasure | null;
  },
): PublicRead {
  const recent = versions.filter((v) => within(v.at, deps.since, deps.now));
  const events: EventInput[] = recent.map((v) => ({
    clientId: `version:${v.version}`,
    kind: "release",
    title: clip(`Released ${name} ${v.version}`),
    at: v.at,
    sourceId: source.id,
    url: extra.version(v.version),
  }));
  const lines: FactLine[] = [];
  if (description) {
    lines.push({
      name: "description",
      text: clip(description, 400),
      source: extra.page,
    });
  }
  const latest = versions[0];
  if (latest) {
    lines.push({
      name: "latest",
      text: `Latest version ${latest.version}, ${latest.at.slice(0, 10)}`,
      source: extra.page,
    });
  }
  lines.push({
    name: "releases",
    text: `${plural(recent.length, "release", "releases")} in the last twelve weeks`,
    source: extra.page,
  });
  if (extra.downloads) {
    lines.push({
      name: "downloads",
      text: extra.downloads.title,
      source: extra.page,
    });
  }
  return {
    name,
    description,
    events,
    lines,
    measures: extra.downloads ? [extra.downloads] : [],
  };
}

const hfInfoSchema = z.object({
  id: z.string().min(1),
  downloads: count,
  likes: count,
});
const hfCommitsSchema = z.array(
  z.object({ id: z.string().min(1), title: field, date: field }),
);

async function readHuggingFace(
  source: { id: string; url: string; label: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const path = source.url.replace(/^https:\/\/huggingface\.co\//u, "");
  const [kind, repo] = path.startsWith("spaces/")
    ? ["spaces", path.slice(7)]
    : path.startsWith("datasets/")
      ? ["datasets", path.slice(9)]
      : ["models", path];
  const info = await getJson(
    `https://huggingface.co/api/${kind}/${repo}`,
    deps,
    hfInfoSchema,
  );
  if (!info) {
    return null;
  }
  const commits =
    (await getJson(
      `https://huggingface.co/api/${kind}/${repo}/commits/main`,
      deps,
      hfCommitsSchema,
    )) ?? [];
  const events: EventInput[] = [];
  for (const commit of commits) {
    const at = isoOf(commit.date);
    if (within(at, deps.since, deps.now)) {
      events.push({
        clientId: `commit:${commit.id}`,
        kind: "commit",
        title: clip(commit.title ?? "Commit"),
        at,
        sourceId: source.id,
        url: `${source.url}/commit/${commit.id}`,
      });
    }
  }
  const measures: PublicMeasure[] = [];
  const lines: FactLine[] = [
    {
      name: "commits",
      text: `${plural(events.length, "commit", "commits")} in the last twelve weeks${commits.length >= 50 ? " (of the latest 50 read)" : ""}`,
      source: `${source.url}/commits/main`,
    },
  ];
  if (info.downloads !== null && info.downloads !== undefined) {
    const title = `${plural(info.downloads, "download", "downloads")} in the last 30 days, per Hugging Face`;
    measures.push({
      key: "downloads30d",
      name: "Downloads last 30 days",
      value: info.downloads,
      title,
    });
    lines.push({ name: "downloads", text: title, source: source.url });
  }
  if (info.likes !== null && info.likes !== undefined) {
    lines.push({
      name: "likes",
      text: `${plural(info.likes, "like", "likes")} on Hugging Face`,
      source: source.url,
    });
  }
  return { name: source.label, description: null, events, lines, measures };
}

// ---------------------------------------------------------------- events hosted

const lumaPageSchema = z.object({
  props: z.object({
    pageProps: z.object({
      initialData: z.object({
        data: z.object({
          calendar: z.object({
            api_id: z.string().min(1),
            name: field,
            description_short: field,
          }),
          follower_count: count,
          upcoming_event_count: count,
        }),
      }),
    }),
  }),
});
const lumaItemsSchema = z.object({
  entries: z
    .array(
      z.object({
        event: z.object({
          api_id: field,
          name: field,
          start_at: field,
          url: field,
        }),
      }),
    )
    .default([]),
});

async function readLuma(
  source: { id: string; url: string; label: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const page = nextData(
    await get(source.url, deps, "text/html"),
    lumaPageSchema,
  )?.props.pageProps.initialData.data;
  if (!page) {
    return null;
  }
  const listUrl = `https://api.lu.ma/calendar/get-items?calendar_api_id=${page.calendar.api_id}&period=past&pagination_limit=50`;
  const past = (await getJson(listUrl, deps, lumaItemsSchema))?.entries ?? [];
  const events: EventInput[] = [];
  for (const { event } of past) {
    const at = isoOf(event.start_at);
    const id = event.api_id ?? event.url;
    if (id && event.name && within(at, deps.since, deps.now)) {
      events.push({
        clientId: `hosted:${id}`,
        kind: "release",
        title: clip(`Hosted: ${event.name}`),
        at,
        sourceId: source.id,
        url: !event.url
          ? source.url
          : /^https?:/u.test(event.url)
            ? event.url
            : `https://luma.com/${event.url}`,
      });
    }
  }
  const lines: FactLine[] = [
    {
      name: "hosted",
      text: `${plural(events.length, "event", "events")} hosted in the last twelve weeks, per Luma`,
      source: source.url,
    },
  ];
  if (
    page.upcoming_event_count !== null &&
    page.upcoming_event_count !== undefined
  ) {
    lines.push({
      name: "upcoming",
      text: `${plural(page.upcoming_event_count, "event", "events")} coming up`,
      source: source.url,
    });
  }
  const measures: PublicMeasure[] = [];
  if (page.follower_count !== null && page.follower_count !== undefined) {
    const title = `${plural(page.follower_count, "follower", "followers")} on Luma`;
    measures.push({
      key: "followers",
      name: "Followers",
      value: page.follower_count,
      title,
    });
    lines.push({ name: "followers", text: title, source: source.url });
  }
  return {
    name: page.calendar.name,
    description: page.calendar.description_short,
    events,
    lines,
    measures,
  };
}

const meetupPageSchema = z.object({
  props: z.object({
    pageProps: z.object({
      __APOLLO_STATE__: z.record(z.string(), z.unknown()),
    }),
  }),
});
const meetupGroupSchema = z.object({
  name: z.string().min(1),
  stats: z
    .object({ memberCounts: z.object({ all: count }).nullish() })
    .nullish(),
});
const meetupEventSchema = z.object({
  title: field,
  dateTime: field,
  eventUrl: field,
  going: z.object({ totalCount: count }).nullish(),
});

async function readMeetup(
  source: { id: string; url: string; label: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const pastUrl = `${source.url}events/?type=past`;
  const state = nextData(
    await get(pastUrl, deps, "text/html"),
    meetupPageSchema,
  )?.props.pageProps.__APOLLO_STATE__;
  const entries = Object.entries(state ?? {});
  const groupEntry = entries.find(([key]) => key.startsWith("Group:"));
  const group = groupEntry
    ? meetupGroupSchema.safeParse(groupEntry[1]).data
    : undefined;
  if (!group) {
    return null;
  }
  const events: EventInput[] = [];
  for (const [key, value] of entries) {
    const event = key.startsWith("Event:")
      ? meetupEventSchema.safeParse(value).data
      : undefined;
    const at = isoOf(event?.dateTime);
    if (!event?.title || !within(at, deps.since, deps.now)) {
      continue;
    }
    const going = event.going?.totalCount;
    events.push({
      clientId: `hosted:${key.slice(6)}`,
      kind: "release",
      title: clip(
        `Hosted: ${event.title}${going !== null && going !== undefined ? ` (${plural(going, "person", "people")} going)` : ""}`,
      ),
      at,
      sourceId: source.id,
      url: event.eventUrl ?? pastUrl,
    });
  }
  const lines: FactLine[] = [
    {
      name: "hosted",
      text: `${plural(events.length, "event", "events")} hosted in the last twelve weeks, per Meetup`,
      source: pastUrl,
    },
  ];
  const measures: PublicMeasure[] = [];
  const members = group.stats?.memberCounts?.all;
  if (members !== null && members !== undefined) {
    const title = `${plural(members, "member", "members")} on Meetup`;
    measures.push({ key: "members", name: "Members", value: members, title });
    lines.push({ name: "members", text: title, source: source.url });
  }
  return { name: group.name, description: null, events, lines, measures };
}

// ---------------------------------------------------------------- campaigns

const kickstarterSchema = z.object({
  project: z.object({
    state: z.string().min(1),
    backers_count: z.number(),
    pledged: count,
    state_changed_at: count,
  }),
});

async function readKickstarter(
  source: { id: string; url: string; label: string },
  deps: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  const statsUrl = `${source.url}/stats.json`;
  const project = (await getJson(statsUrl, deps, kickstarterSchema))?.project;
  if (!project) {
    return null;
  }
  const { state, backers_count: backers, pledged } = project;
  const changed = isoOfSeconds(project.state_changed_at);
  const events: EventInput[] = [];
  if (state === "successful" && within(changed, deps.since, deps.now)) {
    events.push({
      clientId: `campaign:${state}`,
      kind: "release",
      title: "Kickstarter campaign funded",
      at: changed,
      sourceId: source.id,
      url: source.url,
    });
  }
  const lines: FactLine[] = [
    {
      name: "state",
      text: `Campaign ${state}${changed ? ` since ${changed.slice(0, 10)}` : ""}, per Kickstarter`,
      source: statsUrl,
    },
    {
      name: "backers",
      text: `${plural(backers, "backer", "backers")}, per Kickstarter`,
      source: statsUrl,
    },
  ];
  const measures: PublicMeasure[] = [
    {
      key: "backers",
      name: "Backers",
      value: backers,
      title: `${plural(backers, "backer", "backers")} on Kickstarter`,
    },
  ];
  if (pledged !== null && pledged !== undefined) {
    // Kickstarter's stats name no currency, so none is added here.
    const title = `${pledged.toLocaleString("en-US")} pledged, in the campaign's own currency`;
    lines.push({ name: "pledged", text: title, source: statsUrl });
    measures.push({ key: "pledged", name: "Pledged", value: pledged, title });
  }
  return { name: source.label, description: null, events, lines, measures };
}

// ---------------------------------------------------------------- one read

/**
 * Read one recognized source now. Null when its service didn't answer as it
 * does in public (gone, renamed, or a page we can't read), so nothing is
 * written. A host whose robots.txt keeps the page from automated readers
 * gives a read with one line saying so, and nothing else (`refused`).
 */
export async function readPublicSource(
  reader: PublicReader,
  source: { id: string; url: string; label: string },
  deps: PublicReadDeps = {},
): Promise<PublicRead | null> {
  const now = deps.now ?? new Date();
  const since = deps.since ?? new Date(now.getTime() - 84 * DAY_MS);
  const full = { ...deps, now, since };
  try {
    return await readWith(reader, source, full);
  } catch (error) {
    if (error instanceof ReadRefused) {
      return {
        name: null,
        description: null,
        events: [],
        lines: [error.line],
        measures: [],
        refused: true,
      };
    }
    throw error;
  }
}

function readWith(
  reader: PublicReader,
  source: { id: string; url: string; label: string },
  full: Required<Pick<PublicReadDeps, "now" | "since">> & PublicReadDeps,
): Promise<PublicRead | null> {
  switch (reader) {
    case "youtube":
      return readYouTube(source, full);
    case "podcast":
      return readPodcast(source, full);
    case "feed":
      return readFeed(source, feedUrlOf(source.url), "feed", full);
    case "shopify":
      return readShopify(source, full);
    case "npm":
      return readNpm(source, full);
    case "pypi":
      return readPypi(source, full);
    case "huggingface":
      return readHuggingFace(source, full);
    case "luma":
      return readLuma(source, full);
    case "meetup":
      return readMeetup(source, full);
    case "kickstarter":
      return readKickstarter(source, full);
  }
}

// ---------------------------------------------------------------- proof

/** Where the owner puts the code, in their service's words. */
export const PROOF_PLACE: Readonly<Record<PublicReader, string>> = {
  youtube: "the channel's description",
  feed: "its description or bio",
  podcast: "the show's description",
  shopify: "the store's homepage description",
  npm: "the package's README or description",
  pypi: "the project's description (its README)",
  huggingface: "the README",
  luma: "the calendar's description",
  meetup: "the group's description",
  kickstarter: "the campaign's short description",
};

/** The description a page gives search engines and link previews, decoded. */
function pageDescription(html: string | null): string {
  if (!html) {
    return "";
  }
  return [
    ...html.matchAll(
      /<meta\b[^>]*(?:name|property)=["'](?:description|og:description|twitter:description)["'][^>]*>/giu,
    ),
  ]
    .map((m) => /content=["']([^"']*)["']/iu.exec(m[0])?.[1] ?? "")
    .map((value) => decodeHtmlEntities(value))
    .join("\n");
}

/** A feed's own words about itself: its title, description and summary. */
function feedHead(xml: string | null): string {
  const head = (xml ?? "").split(/<(?:item|entry)\b/iu)[0] ?? "";
  return ["title", "description", "subtitle", "itunes:summary"]
    .map((name) => tag(head, name) ?? "")
    .join("\n");
}

/**
 * The words the owner of a source controls on its public page: a channel's
 * description, a feed's own description, a package's README, a group's
 * description. Never comments or anything a visitor can write. Throws
 * `ReadRefused` when the host's rules keep the page from automated readers.
 */
export async function proofText(
  reader: PublicReader,
  source: { url: string },
  deps: PublicReadDeps = {},
): Promise<string> {
  const { url } = source;
  switch (reader) {
    case "youtube":
      return pageDescription(await get(url, deps, "text/html"));
    case "feed": {
      const parsed = new URL(url);
      const xml = await get(
        feedUrlOf(url),
        deps,
        "application/rss+xml, application/atom+xml, application/xml, text/xml",
      );
      // Medium's feed describes itself as Medium's; the bio is on the profile.
      const bio =
        hostOf(parsed) === "medium.com"
          ? pageDescription(await get(url, deps, "text/html"))
          : "";
      return `${feedHead(xml)}\n${bio}`;
    }
    case "podcast": {
      const id = /\/id(\d{4,})/u.exec(url)?.[1];
      const show = id
        ? (
            await getJson(
              `https://itunes.apple.com/lookup?id=${id}&entity=podcast`,
              deps,
              lookupSchema,
            )
          )?.results[0]
        : undefined;
      return show?.feedUrl
        ? feedHead(
            await get(
              show.feedUrl,
              deps,
              "application/rss+xml, application/xml, text/xml",
            ),
          )
        : "";
    }
    case "shopify":
      return pageDescription(
        await get(`${new URL(url).origin}/`, deps, "text/html"),
      );
    case "npm": {
      const name = url.replace(/^https:\/\/www\.npmjs\.com\/package\//u, "");
      const body = await getJson(
        `https://registry.npmjs.org/${name.replace("/", "%2F")}`,
        deps,
        z.object({ description: field, readme: field }),
        REGISTRY_BYTES,
      );
      return `${body?.description ?? ""}\n${body?.readme ?? ""}`;
    }
    case "pypi": {
      const html = await get(`${url}/`, deps, "text/html");
      const readme =
        /<div class="project-description">([\s\S]*?)<div class="project-description__sidebar">/u.exec(
          html ?? "",
        )?.[1] ?? "";
      return `${pageDescription(html)}\n${decodeHtmlEntities(readme.replace(/<[^>]+>/gu, " "))}`;
    }
    case "huggingface": {
      const path = url.replace(/^https:\/\/huggingface\.co\//u, "");
      return (
        (await get(
          `https://huggingface.co/${path}/raw/main/README.md`,
          deps,
          "text/plain",
        )) ?? ""
      );
    }
    case "luma": {
      const html = await get(url, deps, "text/html");
      const calendar = nextData(html, lumaPageSchema)?.props.pageProps
        .initialData.data.calendar;
      return `${pageDescription(html)}\n${calendar?.description_short ?? ""}`;
    }
    case "meetup": {
      const html = await get(url, deps, "text/html");
      const state = nextData(html, meetupPageSchema)?.props.pageProps
        .__APOLLO_STATE__;
      const group = Object.entries(state ?? {}).find(([key]) =>
        key.startsWith("Group:"),
      )?.[1];
      const description = z.object({ description: field }).safeParse(group)
        .data?.description;
      return `${pageDescription(html)}\n${description ?? ""}`;
    }
    case "kickstarter":
      return pageDescription(await get(url, deps, "text/html"));
  }
}

/** A short code for a project to show on a page it says it runs: bp- and six letters or digits. */
export function proofCodeFrom(bytes: Uint8Array): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  return `bp-${Array.from(bytes.slice(0, 6), (b) => alphabet[b % alphabet.length]).join("")}`;
}

/** Whether a page's owner-written words carry the code, however it is cased. */
export function showsCode(text: string, code: string): boolean {
  return text.toLowerCase().includes(code.toLowerCase());
}
