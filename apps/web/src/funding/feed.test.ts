import { describe, expect, it } from "vitest";

import { fundingDeadlinesCalendar } from "./calendar";
import type { FundingProgram } from "./contracts";
import { FUNDING_FEED_META, fundingFeedItem } from "./feed";

import { jsonFeed, rssFeed } from "@/lib/feeds";

const base = {
  organizer: { name: "Fixture Fund & Co", url: "https://fixture.example/" },
  summary: "A fixture program <for> founders.",
  sourceUrl: "https://fixture.example/program",
  applyUrl: "https://fixture.example/apply",
  opensAt: null,
  checkedAt: "2026-12-15",
  rules: [],
  facts: [
    {
      field: "award",
      text: "Up to $50,000.",
      quote: "awards of up to $50,000",
    },
  ],
} as const;

const PITCH: FundingProgram = {
  ...base,
  id: "winter-pitch",
  name: "Winter Pitch Night",
  kind: "competition",
  status: "deadline",
  deadline: "2027-01-15",
};

const ROLLING: FundingProgram = {
  ...base,
  id: "rolling-loan",
  name: "Rolling Loan",
  kind: "loan",
  status: "rolling",
  deadline: null,
};

describe("funding feed", () => {
  it("names the deadline, quotes the facts and carries a cite line", () => {
    const item = fundingFeedItem(PITCH);
    expect(item.title).toBe(
      "Winter Pitch Night (Competition): apply by Fri, Jan 15, 2027",
    );
    expect(item.url).toBe("https://buffaloprojects.com/funding/winter-pitch");
    expect(item.sourceUrl).toBe("https://fixture.example/apply");
    expect(item.text).toContain('Award: "awards of up to $50,000"');
    // A new round is a new item, so feed readers post it again.
    expect(item.id).toBe("funding:winter-pitch:2027-01-15");
    expect(fundingFeedItem(ROLLING).title).toContain("open now, no deadline");

    const json = JSON.parse(jsonFeed(FUNDING_FEED_META, [item]));
    expect(json.version).toBe("https://jsonfeed.org/version/1.1");
    expect(json.feed_url).toBe("https://buffaloprojects.com/funding/feed.json");
    expect(json.items[0]._buffalo_projects.cite).toBe(
      "Via Buffalo Projects (https://buffaloprojects.com/funding/winter-pitch), from https://fixture.example/apply",
    );
  });

  it("escapes RSS text and links its own feed", () => {
    const rss = rssFeed(FUNDING_FEED_META, [fundingFeedItem(PITCH)]);
    expect(rss).toContain("Fixture Fund &amp; Co");
    expect(rss).toContain("&lt;for&gt;");
    expect(rss).not.toContain("<for>");
    expect(rss).toContain(
      '<atom:link href="https://buffaloprojects.com/funding/feed.xml" rel="self"',
    );
  });

  it("puts every dated program in one calendar and skips rolling ones", () => {
    const ics = fundingDeadlinesCalendar(
      [PITCH, ROLLING],
      new Date("2026-12-15T15:00:00Z"),
    );
    expect(ics.match(/BEGIN:VEVENT/gu)).toHaveLength(1);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270115");
    expect(ics).toContain("X-WR-CALNAME:");
    expect(ics.split("\r\n").every((line) => line.length <= 75)).toBe(true);
  });
});
