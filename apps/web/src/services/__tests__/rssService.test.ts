import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const { mockCreate, mockFetch, mockFetchPublic, mockReadResponseText } =
  vi.hoisted(() => ({
    mockCreate: vi.fn(),
    mockFetch: vi.fn(),
    mockFetchPublic: vi.fn(),
    mockReadResponseText: vi.fn(),
  }));

const originalFetch = global.fetch;

import * as artifactParserService from "../artifactParserService";
import * as workEntryService from "../workEntryService";

vi.spyOn(artifactParserService, "fetchPublic").mockImplementation(
  mockFetchPublic,
);
vi.spyOn(artifactParserService, "readResponseText").mockImplementation(
  mockReadResponseText,
);
// Keep the sibling-owned write path behind its real service interface so this
// suite exercises feed parsing and the idempotency payload without Firestore.
vi.spyOn(workEntryService, "createWorkEntryIdempotent").mockImplementation(
  mockCreate,
);

const {
  createDraftFromPost,
  parseFeed,
  parseFeedTitle,
  pollFeedForBuilder,
  validateFeedUrl,
} = await import("../rssService");

const RSS = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <title>Jane's Blog</title>
  <item>
    <title>Shipped a civic dashboard</title>
    <link>https://jane.blog/civic</link>
    <guid>https://jane.blog/civic</guid>
    <pubDate>Wed, 10 Jun 2026 12:00:00 GMT</pubDate>
  </item>
  <item>
    <title><![CDATA[Notes &amp; next steps]]></title>
    <link>https://jane.blog/notes</link>
    <guid isPermaLink="false">post-002</guid>
    <pubDate>Mon, 08 Jun 2026 09:00:00 GMT</pubDate>
  </item>
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Ghost Feed</title>
  <entry>
    <title>Launched v2</title>
    <link rel="alternate" href="https://ghost.io/v2"/>
    <id>tag:ghost.io,2026:/v2</id>
    <published>2026-06-09T15:00:00Z</published>
  </entry>
</feed>`;

describe("rssService.validateFeedUrl", () => {
  it("accepts http(s) URLs and rejects junk", () => {
    expect(validateFeedUrl("https://jane.blog/feed")).toBe(
      "https://jane.blog/feed",
    );
    expect(validateFeedUrl("  https://x.com/rss  ")).toBe("https://x.com/rss");
    expect(validateFeedUrl("ftp://x.com/rss")).toBeNull();
    expect(validateFeedUrl("not a url")).toBeNull();
    expect(validateFeedUrl("")).toBeNull();
  });
});

describe("rssService.parseFeed", () => {
  it("parses RSS items into normalized posts", () => {
    const posts = parseFeed(RSS);
    expect(posts).toHaveLength(2);
    expect(posts[0]).toMatchObject({
      title: "Shipped a civic dashboard",
      link: "https://jane.blog/civic",
      guid: "https://jane.blog/civic",
    });
    expect(posts[0]!.publishedAt?.toISOString()).toBe(
      "2026-06-10T12:00:00.000Z",
    );
    // CDATA + entity decoding + non-permalink guid.
    expect(posts[1]!.title).toBe("Notes & next steps");
    expect(posts[1]!.guid).toBe("post-002");
  });

  it("parses Atom entries (link href + id + published)", () => {
    const posts = parseFeed(ATOM);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({
      title: "Launched v2",
      link: "https://ghost.io/v2",
      guid: "tag:ghost.io,2026:/v2",
    });
    expect(posts[0]!.publishedAt?.toISOString()).toBe(
      "2026-06-09T15:00:00.000Z",
    );
  });

  it("never fabricates: items without a title or stable id are skipped", () => {
    const xml = `<rss><channel>
      <item><link>https://x.com/a</link></item>
      <item><title>Has title but no id or link</title></item>
    </channel></rss>`;
    // First item: no title → skip. Second: title but no guid/id/link → skip.
    expect(parseFeed(xml)).toHaveLength(0);
  });

  it("reads the channel/feed title, not a post title", () => {
    expect(parseFeedTitle(RSS)).toBe("Jane's Blog");
    expect(parseFeedTitle(ATOM)).toBe("Ghost Feed");
  });
});

describe("rssService draft creation (write-trust + idempotency)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreate.mockResolvedValue({ id: "we_abc", created: true });
  });

  it("forces every post to a private, agent-drafted review draft", async () => {
    await createDraftFromPost("builder-1", {
      guid: "https://jane.blog/civic",
      title: "Shipped a civic dashboard",
      link: "https://jane.blog/civic",
      publishedAt: new Date("2026-06-10T12:00:00Z"),
    });

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const [builderId, sourceRef, data] = mockCreate.mock.calls[0]!;
    expect(builderId).toBe("builder-1");
    // Idempotency key = the post guid.
    expect(sourceRef).toBe("https://jane.blog/civic");
    expect(data.source).toBe("rss");
    // Write-trust: rss → draft, regardless of the requested "public".
    expect(data.visibility).toBe("private");
    expect(data.agentDrafted).toBe(true);
    expect(data.occurredAt.toISOString()).toBe("2026-06-10T12:00:00.000Z");
    expect(data.evidenceLinks).toEqual(["https://jane.blog/civic"]);
  });

  it("defaults occurredAt to now when the post has no date", async () => {
    await createDraftFromPost("builder-1", {
      guid: "g1",
      title: "Dateless post",
    });
    const data = mockCreate.mock.calls[0]![2];
    expect(data.occurredAt).toBeInstanceOf(Date);
  });
});

describe("rssService.pollFeedForBuilder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
    mockFetchPublic.mockImplementation((url: string, init: RequestInit) =>
      global.fetch(url, init),
    );
    mockReadResponseText.mockImplementation(
      async (response: { text: () => Promise<string> }) => response.text(),
    );
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("creates a draft per post and reports new vs duplicate", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: async () => RSS,
    });
    // First post is new, second is a duplicate (idempotent no-op).
    mockCreate
      .mockResolvedValueOnce({ id: "we_1", created: true })
      .mockResolvedValueOnce({ id: "we_2", created: false });

    const result = await pollFeedForBuilder(
      "builder-1",
      "https://jane.blog/feed",
    );
    expect(result.posts).toBe(2);
    expect(result.created).toBe(1);
    expect(mockCreate).toHaveBeenCalledTimes(2);
  });

  it("returns zero created when the feed is unreachable", async () => {
    mockFetch.mockResolvedValue({ ok: false });
    const result = await pollFeedForBuilder(
      "builder-1",
      "https://dead.blog/feed",
    );
    expect(result).toEqual({ created: 0, posts: 0 });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("uses the guarded public fetch and bounded response reader", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      text: async () => RSS,
    });
    mockCreate.mockResolvedValue({ id: "we_1", created: true });

    await pollFeedForBuilder("builder-1", "https://jane.blog/feed");

    expect(mockFetchPublic).toHaveBeenCalledWith(
      "https://jane.blog/feed",
      expect.objectContaining({
        headers: expect.objectContaining({
          "User-Agent": expect.any(String),
        }),
        signal: expect.any(AbortSignal),
      }),
    );
    expect(mockReadResponseText).toHaveBeenCalledWith(
      expect.objectContaining({ ok: true }),
      1_000_000,
    );
  });

  it("does not create drafts when guarded fetch rejects the feed", async () => {
    mockFetchPublic.mockResolvedValue(null);

    const result = await pollFeedForBuilder(
      "builder-1",
      "http://169.254.169.254/latest/meta-data",
    );

    expect(result).toEqual({ created: 0, posts: 0 });
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
