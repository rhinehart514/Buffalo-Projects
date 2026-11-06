import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { EVENT_FEEDS, type EventFeed } from "./feeds";
import { parseJsonLdEvents } from "./jsonLd";
import { readEventFeed } from "./sourceReader";
import { parseSquarespaceEvents } from "./squarespace";
import { parseTribeEvents, readTribePage, tribeFirstPageUrl } from "./tribe";

const NOW = new Date("2026-11-06T17:00:00Z");
const fixture = (name: string) =>
  readFileSync(`src/events/__fixtures__/big-venues/${name}`, "utf8");
function feed(id: string): EventFeed {
  const found = EVENT_FEEDS.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Missing feed ${id}`);
  }
  return found;
}
const town = feed("jsonld-town-ballroom");
const detailUrl =
  "https://townballroom.com/event/eazybaked-distinct-motive/town-ballroom/buffalo-new-york/";
const allowRobots = {
  check: async () => ({ allowed: true as const, rule: null }),
};

describe("recorded official venue calendars (November 6, 2026)", () => {
  it("reads Town Ballroom's own Event data, without treating its placeholder $0 as free admission", () => {
    const result = parseJsonLdEvents(
      fixture("town-ballroom-event.html"),
      town,
      NOW,
    );
    expect(result.rejected).toEqual([]);
    expect(result.records).toHaveLength(1);
    expect(result.records[0]).toMatchObject({
      name: "Eazybaked & Distinct Motive",
      dateOrCadence: "2026-11-06 8:00 PM",
      venue: "Town Ballroom, 681 S. Main Street, Buffalo, New York",
      sourceUrl: detailUrl,
      sourceImageUrl:
        "https://townballroom.com/wp-content/uploads/2026/10/eazybaked-distinct-motive.jpeg",
      ticketUrl:
        "https://www.etix.com/ticket/p/99862416/eazybaked-distinct-motive-buffalo-town-ballroom-buffalony?partner_id=100",
      description: null,
    });
    expect(result.records[0]?.admission).toBeUndefined();
  });

  it.each([true, false])(
    "deduplicates official links, paces requests, and reads descriptions without visiting ticket vendors (prefetched: %s)",
    async (prefetched) => {
      const requested: string[] = [];
      const waits: number[] = [];
      const index =
        fixture("town-ballroom-list.html") +
        '<div class="eventMoreInfo"><a href="https://www.etix.com/ticket/forbidden">Tickets</a><a href="http://townballroom.com/insecure">Insecure</a></div>';
      const { result } = await readEventFeed(
        town,
        {
          now: NOW,
          robots: allowRobots,
          sleep: async (ms) => {
            waits.push(ms);
          },
          fetcher: async (url) => {
            requested.push(url);
            if (url === town.url) {
              return new Response(index);
            }
            if (url !== detailUrl) {
              throw new Error(`Unexpected request ${url}`);
            }
            return new Response(fixture("town-ballroom-event.html"));
          },
        },
        prefetched ? index : undefined,
      );
      expect(requested).toEqual(
        prefetched ? [detailUrl] : [town.url, detailUrl],
      );
      expect(waits).toEqual([1000]);
      expect(result.records).toHaveLength(1);
      expect(result.records[0]?.description).toContain("MNM Presents");
      expect(result.records[0]?.description?.length).toBeLessThanOrEqual(600);
      expect(result.records[0]?.description).not.toMatch(/<[^>]*>/);
    },
  );

  it("fails on empty or oversized lists and missing structured detail data instead of reporting healthy partial coverage", async () => {
    const options = {
      now: NOW,
      robots: allowRobots,
      sleep: async () => {},
      fetcher: async () => new Response("<h1>No structured event</h1>"),
    };
    await expect(
      readEventFeed(town, options, "<p>Calendar moved</p>"),
    ).rejects.toThrow(/empty or exceeds/);
    const second =
      '<div class="eventMoreInfo"><a href="https://townballroom.com/event/second/">Second</a></div>';
    await expect(
      readEventFeed(
        { ...town, maxEvents: 1 },
        options,
        fixture("town-ballroom-list.html") + second,
      ),
    ).rejects.toThrow(/exceeds/);
    await expect(
      readEventFeed(town, options, fixture("town-ballroom-list.html")),
    ).rejects.toThrow(/no longer publishes/);
  });

  it("omits invalid media and offer URLs and keeps one event when the markup repeats it", () => {
    const html = fixture("town-ballroom-event.html")
      .replace(
        '"https://townballroom.com/wp-content/uploads/2026/10/eazybaked-distinct-motive.jpeg"',
        '"javascript:alert(1)"',
      )
      .replace(
        '"https://www.etix.com/ticket/p/99862416/eazybaked-distinct-motive-buffalo-town-ballroom-buffalony?partner_id=100"',
        '"http://tickets.example.com/"',
      );
    const { records } = parseJsonLdEvents(html + html, town, NOW);
    expect(records).toHaveLength(1);
    expect(records[0]?.sourceImageUrl).toBeUndefined();
    expect(records[0]?.ticketUrl).toBeUndefined();
  });

  it("keeps later shows when earlier pages contain large metadata graphs", () => {
    const metadata = `<script type="application/ld+json">${JSON.stringify({
      "@type": "WebPage",
      items: Array.from({ length: 250 }, () => ({ name: "Navigation" })),
    })}</script>`;
    const event = fixture("town-ballroom-event.html");
    const pages = Array.from({ length: 12 }, () => metadata + event);
    pages.push(
      event.replace("Eazybaked &amp; Distinct Motive", "Later announced show"),
    );
    expect(
      parseJsonLdEvents(pages, town, NOW).records.map((record) => record.name),
    ).toEqual(["Eazybaked & Distinct Motive", "Later announced show"]);
  });

  it("reads separate Kavinoky performances, their published address and poster", () => {
    const result = parseSquarespaceEvents(
      fixture("kavinoky-list.html"),
      feed("squarespace-kavinoky"),
      NOW,
    );
    expect(result.rejected).toEqual([]);
    expect(result.records).toHaveLength(3);
    expect(new Set(result.records.map((record) => record.id)).size).toBe(3);
    expect(result.records[0]).toMatchObject({
      name: "Julius Caesar",
      dateOrCadence: "2026-11-06 7:30 PM to 9:30 PM",
      venue:
        "D'Youville Kavinoky Theatre, 320 Porter Avenue, Buffalo, NY 14201",
    });
    expect(result.records[0]?.sourceImageUrl).toContain(
      "images.squarespace-cdn.com",
    );
  });

  it("preserves BPO media and includes the announced season in the request window", () => {
    const bpo = feed("tribe-bpo");
    const result = parseTribeEvents(
      [readTribePage(fixture("bpo.json"))],
      bpo,
      NOW,
    );
    expect(result.rejected).toEqual([]);
    expect(result.records[0]?.sourceImageUrl).toContain(
      "bpo.org/wp-content/uploads/",
    );
    for (const id of [
      "tribe-bpo",
      "tribe-kleinhans",
      "tribe-riviera-theatre",
    ]) {
      expect(
        new URL(tribeFirstPageUrl(feed(id), NOW)).searchParams.get("end_date"),
      ).toBe("2027-11-06 23:59:59");
    }
    expect(feed("libcal-buffalo-erie-library").horizonDays).toBe(30);
  });
});
