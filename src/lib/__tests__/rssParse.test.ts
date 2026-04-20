import { describe, expect, it } from "vitest";

import { parseRSS } from "../rssParse";

const RSS = `<?xml version="1.0"?>
<rss><channel>
  <title>Example Pub</title>
  <link>https://example.substack.com</link>
  <item>
    <title><![CDATA[First Post]]></title>
    <link>https://example.substack.com/p/first</link>
    <guid>https://example.substack.com/p/first</guid>
    <pubDate>Mon, 01 Apr 2026 00:00:00 GMT</pubDate>
    <description>&lt;p&gt;hello world&lt;/p&gt;</description>
  </item>
  <item>
    <title>Second</title>
    <link>https://example.substack.com/p/second</link>
    <guid>guid-2</guid>
    <pubDate>Tue, 02 Apr 2026 00:00:00 GMT</pubDate>
  </item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom Pub</title>
  <entry>
    <id>urn:foo</id>
    <title>Atom First</title>
    <link href="https://ex.com/a"/>
    <updated>2026-04-01T00:00:00Z</updated>
  </entry>
</feed>`;

describe("parseRSS", () => {
  it("parses RSS 2.0 items with guid, link, pubDate, title", () => {
    const feed = parseRSS(RSS);
    expect(feed.title).toBe("Example Pub");
    expect(feed.items).toHaveLength(2);
    expect(feed.items[0]!.title).toBe("First Post");
    expect(feed.items[0]!.link).toContain("/p/first");
    expect(feed.items[0]!.guid).toContain("/p/first");
    expect(feed.items[0]!.pubDate).toBeInstanceOf(Date);
  });

  it("falls back to Atom when no <item>s exist", () => {
    const feed = parseRSS(ATOM);
    expect(feed.items).toHaveLength(1);
    expect(feed.items[0]!.title).toBe("Atom First");
    expect(feed.items[0]!.link).toBe("https://ex.com/a");
    expect(feed.items[0]!.guid).toBe("urn:foo");
  });

  it("returns empty items for non-feed input", () => {
    const feed = parseRSS("<html><body>not a feed</body></html>");
    expect(feed.items).toHaveLength(0);
  });
});
