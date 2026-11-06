import { describe, expect, it } from "vitest";

import { createFirestoreFixture } from "@/test/firestoreFixture";

import {
  clearCalendarCredentials,
  getCalendarCredentials,
} from "../calendarService";
import { listFeeds, removeFeed } from "../rssService";

describe("legacy Calendar credential persistence", () => {
  it("returns null for absent and incomplete credentials", async () => {
    const fixture = createFirestoreFixture();
    await expect(
      getCalendarCredentials("builder-1", fixture.db),
    ).resolves.toBeNull();
    fixture.seed("builders/builder-1", {
      googleCalendarEmail: "owner@example.com",
    });
    await expect(
      getCalendarCredentials("builder-1", fixture.db),
    ).resolves.toBeNull();
  });

  it("returns connection metadata and clears it", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/builder-1", {
      googleCalendarRefreshToken: "encrypted-token",
      googleCalendarConnectedAt: "2026-08-01T12:00:00.000Z",
      googleCalendarEmail: "owner@example.com",
      privateField: "never returned",
    });
    fixture.seed("builders/builder-2", {
      googleCalendarRefreshToken: "other-owner-token",
    });
    await expect(
      getCalendarCredentials("builder-1", fixture.db),
    ).resolves.toEqual({
      googleCalendarRefreshToken: "encrypted-token",
      googleCalendarConnectedAt: "2026-08-01T12:00:00.000Z",
      googleCalendarEmail: "owner@example.com",
    });
    await clearCalendarCredentials("builder-1", fixture.db);
    await expect(
      getCalendarCredentials("builder-1", fixture.db),
    ).resolves.toBeNull();
    expect(fixture.values.get("builders/builder-1")).not.toHaveProperty(
      "googleCalendarEmail",
    );
    expect(fixture.values.get("builders/builder-1")).not.toHaveProperty(
      "googleCalendarConnectedAt",
    );
    expect(fixture.values.get("builders/builder-1")?.["privateField"]).toBe(
      "never returned",
    );
    await expect(
      getCalendarCredentials("builder-2", fixture.db),
    ).resolves.toMatchObject({
      googleCalendarRefreshToken: "other-owner-token",
    });
  });
});

describe("legacy RSS feed persistence", () => {
  it("lists feeds with native, Firestore, invalid, and absent timestamps", async () => {
    const fixture = createFirestoreFixture();
    const feed = (id: string, createdAt?: Date | { toDate: () => Date }) =>
      fixture.seed(`builders/builder-1/rssFeeds/${id}`, {
        feedUrl: `https://example.com/${id}.xml`,
        createdAt,
      });
    feed("native", new Date("2026-08-01T12:00:00.000Z"));
    feed("firestore", { toDate: () => new Date("2026-08-02T12:00:00.000Z") });
    feed("invalid", {
      toDate: () => {
        throw new Error("invalid");
      },
    });
    feed("absent");

    const feeds = await listFeeds("builder-1", fixture.db);
    expect(feeds.map(({ createdAt }) => createdAt)).toEqual([
      new Date("2026-08-01T12:00:00.000Z"),
      new Date("2026-08-02T12:00:00.000Z"),
      null,
      null,
    ]);
  });

  it("removes exactly the requested feed", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/builder-1/rssFeeds/rss-7", {
      feedUrl: "https://example.com",
    });
    fixture.seed("builders/builder-1/rssFeeds/retained", {
      feedUrl: "https://example.com/retained",
    });
    fixture.seed("builders/builder-2/rssFeeds/rss-7", {
      feedUrl: "https://other.example.com",
    });
    await removeFeed("builder-1", "rss-7", fixture.db);
    expect(
      (await listFeeds("builder-1", fixture.db)).map((feed) => feed.id),
    ).toEqual(["retained"]);
    expect(
      (await listFeeds("builder-2", fixture.db)).map((feed) => feed.id),
    ).toEqual(["rss-7"]);
  });
});
