/**
 * Minimal RSS / Atom parser. No dependencies — regex-based, good enough for
 * Substack, Beehiiv, Ghost, WordPress. If we hit a feed it can't parse,
 * switch to an `rss-parser` dep later.
 */

export interface RSSFeed {
  title?: string;
  link?: string;
  items: RSSItem[];
}

export interface RSSItem {
  guid: string;
  title: string;
  link?: string;
  pubDate?: Date;
  contentSnippet?: string;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractCData(str: string): string {
  const m = str.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  return m ? (m[1] as string) : str;
}

function firstTag(xml: string, tag: string): string | undefined {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = xml.match(re);
  if (!m) {
    return undefined;
  }
  return extractCData(m[1] ?? "").trim();
}

export function parseRSS(xml: string): RSSFeed {
  const items: RSSItem[] = [];
  const channelXml =
    xml.match(/<channel[^>]*>([\s\S]*?)<\/channel>/i)?.[1] ?? xml;

  const feedTitle = firstTag(channelXml, "title");
  const feedLink = firstTag(channelXml, "link");

  const itemRe = /<item[^>]*>([\s\S]*?)<\/item>/gi;
  let match;
  while ((match = itemRe.exec(channelXml)) !== null) {
    const itemXml = match[1] ?? "";
    const title = firstTag(itemXml, "title") ?? "";
    const link = firstTag(itemXml, "link");
    const guidRaw = firstTag(itemXml, "guid");
    const guid = guidRaw || link || title;
    const pubDateRaw = firstTag(itemXml, "pubDate");
    const pubDate = pubDateRaw ? new Date(pubDateRaw) : undefined;
    const description = firstTag(itemXml, "description");
    items.push({
      guid,
      title: stripTags(title),
      ...(link ? { link: link } : {}),
      ...(pubDate && !isNaN(pubDate.getTime()) ? { pubDate } : {}),
      ...(description
        ? { contentSnippet: stripTags(description).slice(0, 500) }
        : {}),
    });
  }

  // Atom feeds use <entry> rather than <item>.
  if (items.length === 0) {
    const atomRe = /<entry[^>]*>([\s\S]*?)<\/entry>/gi;
    while ((match = atomRe.exec(xml)) !== null) {
      const entryXml = match[1] ?? "";
      const title = firstTag(entryXml, "title") ?? "";
      const idTag = firstTag(entryXml, "id");
      const linkMatch = entryXml.match(/<link[^>]*href=["']([^"']+)["']/i);
      const link = linkMatch?.[1];
      const updated =
        firstTag(entryXml, "updated") ?? firstTag(entryXml, "published");
      const pubDate = updated ? new Date(updated) : undefined;
      items.push({
        guid: idTag || link || title,
        title: stripTags(title),
        ...(link ? { link } : {}),
        ...(pubDate && !isNaN(pubDate.getTime()) ? { pubDate } : {}),
      });
    }
  }

  return {
    ...(feedTitle ? { title: stripTags(feedTitle) } : {}),
    ...(feedLink ? { link: feedLink } : {}),
    items,
  };
}
