import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/**
 * One list, two formats: JSON Feed 1.1 for agents and automations, RSS 2.0
 * for feed readers and the Slack and Discord apps that post a feed into a
 * channel. Every item links to its Buffalo Projects page and carries the
 * source it was read from, so whoever repeats it can credit both.
 */
export interface FeedItem {
  id: string;
  /** The Buffalo Projects page for this item. */
  url: string;
  /** The organizer's or source's own page. */
  sourceUrl: string;
  title: string;
  summary: string;
  /** Plain text: the summary plus the facts an agent needs. */
  text: string;
  /** ISO 8601. */
  dateModified: string;
  tags: string[];
}

export interface FeedMeta {
  title: string;
  description: string;
  /** The page a person would open. */
  homePageUrl: string;
  /** This feed's own path, without the extension. */
  feedPath: string;
  /** Kept after the extension, as in "?topic=startups". */
  feedQuery?: string;
}

export const FEED_AUTHOR = { name: "Buffalo Projects", url: PUBLIC_SITE_URL };

/** The line an agent or bot can repeat when it passes an item on. */
export function feedCitation(item: Pick<FeedItem, "url" | "sourceUrl">) {
  return `Via Buffalo Projects (${item.url}), from ${item.sourceUrl}`;
}

export function jsonFeed(meta: FeedMeta, items: readonly FeedItem[]): string {
  return JSON.stringify(
    {
      version: "https://jsonfeed.org/version/1.1",
      title: meta.title,
      description: meta.description,
      home_page_url: meta.homePageUrl,
      feed_url: `${PUBLIC_SITE_URL}${meta.feedPath}.json${meta.feedQuery ?? ""}`,
      language: "en-US",
      authors: [FEED_AUTHOR],
      items: items.map((item) => ({
        id: item.id,
        url: item.url,
        external_url: item.sourceUrl,
        title: item.title,
        summary: item.summary,
        content_text: `${item.text}\n\n${feedCitation(item)}`,
        date_modified: item.dateModified,
        tags: item.tags,
        _buffalo_projects: {
          cite: feedCitation(item),
          source_url: item.sourceUrl,
        },
      })),
    },
    null,
    2,
  );
}

function xml(value: string): string {
  return value
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");
}

export function rssFeed(meta: FeedMeta, items: readonly FeedItem[]): string {
  const self = `${PUBLIC_SITE_URL}${meta.feedPath}.xml${meta.feedQuery ?? ""}`;
  const entries = items.map((item) =>
    [
      "    <item>",
      `      <title>${xml(item.title)}</title>`,
      `      <link>${xml(item.url)}</link>`,
      `      <guid isPermaLink="false">${xml(item.id)}</guid>`,
      `      <description>${xml(`${item.text}\n\n${feedCitation(item)}`)}</description>`,
      ...item.tags.map((tag) => `      <category>${xml(tag)}</category>`),
      `      <source url="${xml(self)}">${xml(meta.title)}</source>`,
      "    </item>",
    ].join("\n"),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${xml(meta.title)}</title>`,
    `    <link>${xml(meta.homePageUrl)}</link>`,
    `    <description>${xml(meta.description)}</description>`,
    "    <language>en-us</language>",
    `    <atom:link href="${xml(self)}" rel="self" type="application/rss+xml"/>`,
    ...entries,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

// Not held by the CDN, so every read reaches the server and is counted.
const CACHE = "private, max-age=300";

export function feedResponse(
  format: "json" | "xml",
  meta: FeedMeta,
  items: readonly FeedItem[],
): Response {
  return format === "json"
    ? new Response(jsonFeed(meta, items), {
        headers: {
          "Content-Type": "application/feed+json; charset=utf-8",
          "Cache-Control": CACHE,
          "Access-Control-Allow-Origin": "*",
        },
      })
    : new Response(rssFeed(meta, items), {
        headers: {
          "Content-Type": "application/rss+xml; charset=utf-8",
          "Cache-Control": CACHE,
          "Access-Control-Allow-Origin": "*",
        },
      });
}

/** A calendar file to subscribe to, or with `download` to add once. */
export function calendarResponse(
  body: string,
  options: { filename: string; cache: string; download?: boolean },
): Response {
  return new Response(body, {
    headers: {
      "Cache-Control": options.cache,
      "Content-Disposition": `${options.download ? "attachment" : "inline"}; filename="${options.filename}.ics"`,
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
}
