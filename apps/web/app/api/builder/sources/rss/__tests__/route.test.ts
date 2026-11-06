// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates owner/API-key authentication and RSS provider persistence while exercising handler authorization and mapping.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyBuilderSubject, verifyApiKey, listFeeds, removeFeed } =
  vi.hoisted(() => ({
    verifyBuilderSubject: vi.fn(),
    verifyApiKey: vi.fn(),
    listFeeds: vi.fn(),
    removeFeed: vi.fn(),
  }));

vi.mock("@/builders/requestAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/lib/http/apiKeyAuth", () => ({ verifyApiKey }));
vi.mock("@/services/rssService", () => ({ listFeeds, removeFeed }));

import { DELETE, GET } from "../route";

describe("RSS saved-feed compatibility route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyBuilderSubject.mockResolvedValue({ uid: "builder-1" });
    verifyApiKey.mockResolvedValue(null);
    removeFeed.mockResolvedValue(undefined);
  });

  it("lists saved feeds for owner inspection", async () => {
    listFeeds.mockResolvedValue([
      {
        id: "rss-1",
        feedUrl: "https://example.com/feed.xml",
        title: "Example",
        createdAt: new Date("2026-08-01T12:00:00.000Z"),
      },
      {
        id: "rss-legacy",
        feedUrl: "https://legacy.example/feed.xml",
        createdAt: null,
      },
    ]);

    const response = await GET(
      new Request("https://buffaloprojects.com/api/builder/sources/rss"),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      feeds: [
        {
          id: "rss-1",
          feedUrl: "https://example.com/feed.xml",
          title: "Example",
          createdAt: "2026-08-01T12:00:00.000Z",
        },
        {
          id: "rss-legacy",
          feedUrl: "https://legacy.example/feed.xml",
          title: null,
          createdAt: null,
        },
      ],
    });
  });

  it("lets the owner remove a saved feed", async () => {
    const response = await DELETE(
      new Request(
        "https://buffaloprojects.com/api/builder/sources/rss?id=rss-1",
        { method: "DELETE" },
      ),
    );

    expect(response.status).toBe(200);
    expect(removeFeed).toHaveBeenCalledWith("builder-1", "rss-1");
  });

  it("requires authentication", async () => {
    verifyBuilderSubject.mockResolvedValue(null);

    const response = await GET(
      new Request("https://buffaloprojects.com/api/builder/sources/rss"),
    );

    expect(response.status).toBe(401);
    expect(listFeeds).not.toHaveBeenCalled();
  });
});
