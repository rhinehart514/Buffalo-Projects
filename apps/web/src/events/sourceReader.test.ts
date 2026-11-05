import "@/jobs/collectors/testRobots";
import { publicFetcher } from "./sourceTransport";
import { calendarCandidates } from "./adapters/ics";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";
import { PAGE_FIXTURE_DIR } from "../../tests/fixtures/events/pages/fixtures";

import type { CollectorFetcher } from "@/jobs/collectors/types";
import type { JevRunner } from "@/services/jev";
import { agreeableJev } from "@/test/fakeJev";

import {
  dataSourceId,
  detectEventSource,
  feedForDetectedSource,
  previewEventSource,
} from "./sourceReader";

const fixture = (name: string) =>
  readFileSync(resolve(process.cwd(), "src/events/__fixtures__", name), "utf8");
const NOW = new Date("2026-09-25T12:00:00Z");

/** Serves fixed bodies by URL and records every request. */
function fetcherFor(pages: Record<string, string>) {
  const requested: string[] = [];
  const fetcher: CollectorFetcher = async (input) => {
    requested.push(input);
    const body = pages[input];
    return body === undefined
      ? new Response("missing", { status: 404 })
      : new Response(body, { status: 200 });
  };
  return { fetcher, requested };
}

async function detectAndPreview(
  url: string,
  pages: Record<string, string>,
  run?: JevRunner,
) {
  const { fetcher, requested } = fetcherFor(pages);
  const options = { now: NOW, fetcher, run };
  const detected = await detectEventSource(url, options);
  const feed = feedForDetectedSource(detected, {
    id: dataSourceId("organization:one", url),
    organization: "Test Organizer",
    type: "meetup",
    audience: "builders",
  });
  return {
    detected,
    feed,
    requested,
    preview: await previewEventSource(detected, feed, options),
  };
}

describe("event source detection", () => {
  it("reads a link that is itself a calendar feed", async () => {
    const url = "https://calendar.example.org/org.ics";
    const { detected, preview } = await detectAndPreview(url, {
      [url]: fixture("meetup.ics").replaceAll(
        "www.meetup.com",
        "calendar.example.org",
      ),
    });

    expect(detected.format).toBe("ics");
    expect(detected.allowedHosts).toEqual(["calendar.example.org"]);
    expect(preview.format).toBe("ics");
    expect(preview.events.length).toBeGreaterThan(0);
    expect(preview.events.every((event) => event.evidence === null)).toBe(true);
  });

  it("derives the Luma calendar feed from a Luma page", async () => {
    const page = "https://luma.com/techbuffalo";
    const feedUrl =
      "https://api.lu.ma/ics/get?entity=calendar&id=cal-TyteaMcDPJRH2TO";
    const { detected, preview, requested } = await detectAndPreview(page, {
      [page]:
        '<html><script>{"calendar":{"api_id":"cal-TyteaMcDPJRH2TO"}}</script></html>',
      [feedUrl]: fixture("luma.ics"),
    });

    expect(requested).toEqual([page, feedUrl]);
    expect(detected).toMatchObject({
      format: "ics",
      url: feedUrl,
      allowedHosts: ["api.lu.ma", "luma.com", "lu.ma"],
    });
    expect(preview.events.map((event) => event.record.name)).toContain(
      "Women in Tech Meetup: Tech Across Generations",
    );
    // The statewide calendar's Rochester lunch is out of scope.
    expect(preview.outOfScopeCount).toBeGreaterThan(0);
  });

  it("derives the Meetup group feed and follows advertised calendar links", () => {
    expect(
      calendarCandidates(
        "<html></html>",
        new URL("https://www.meetup.com/buffalo-code-coffee/events/"),
      ),
    ).toEqual(["https://www.meetup.com/buffalo-code-coffee/events/ical/"]);
    expect(
      calendarCandidates(
        '<link rel="alternate" type="text/calendar" href="/cal.ics"><a href="webcal://org.example.org/feed">Subscribe</a><a href="/about">About</a>',
        new URL("https://org.example.org/events"),
      ),
    ).toEqual([
      "https://org.example.org/cal.ics",
      "https://org.example.org/feed",
    ]);
  });

  it("reads a WordPress site's Events Calendar API ahead of its other feeds", async () => {
    const url = "https://museum.example.org/events/";
    const api =
      "https://museum.example.org/wp-json/tribe/events/v1/events?start_date=2026-09-25&end_date=2026-12-24+23%3A59%3A59&per_page=50";
    const { detected, feed, preview } = await detectAndPreview(url, {
      [url]:
        '<html><body><div class="tribe-events-calendar-list"><a href="/events/list/?ical=1">Export</a></div></body></html>',
      [api]: JSON.stringify({
        events: [
          {
            id: 7,
            url: "https://museum.example.org/event/night-at-the-museum/",
            title: "Night at the Museum",
            start_date: "2026-10-30 18:00:00",
            end_date: "2026-10-30 21:00:00",
            all_day: false,
            timezone: "America/New_York",
            cost: "Free",
            venue: {
              venue: "The Museum",
              address: "1 Museum Ct",
              city: "Buffalo",
              state: "NY",
              zip: "14216",
            },
          },
        ],
      }),
    });

    expect(detected.format).toBe("tribe");
    expect(feed.url).toBe(
      "https://museum.example.org/wp-json/tribe/events/v1/events",
    );
    expect(preview.events.map(({ record }) => record.admission)).toEqual([
      "free",
    ]);
  });

  it("uses schema.org Event markup when there is no feed", async () => {
    const url = "https://hardware.example.org/events";
    const { detected, preview } = await detectAndPreview(url, {
      [url]: fixture("jsonld-events.html"),
    });

    expect(detected.format).toBe("jsonld");
    expect(preview.events).toHaveLength(2);
    expect(preview.events[0]?.record.host).toBe("Test Organizer");
  });

  it("falls back to Jev page reading and shows the quote behind each field", async () => {
    const feedUrl =
      "https://www3.erie.gov/businesshub/call-action-community-business-events";
    const jev = agreeableJev({ kind: "recurring" });

    const { detected, preview } = await detectAndPreview(
      feedUrl,
      {
        [feedUrl]: readFileSync(
          resolve(PAGE_FIXTURE_DIR, "erie-county.html"),
          "utf8",
        ),
      },
      jev.run,
    );

    expect(detected.format).toBe("page");
    // One decision per block with a date or monthly rule.
    expect(jev.calls).toHaveBeenCalledTimes(6);
    expect(preview.aiUnavailable).toBe(false);
    expect(
      preview.events.find(
        ({ record }) => record.id === "business-law-advice-at-wedi-2026-10-06",
      ),
    ).toEqual({
      record: expect.objectContaining({
        name: "Business Law Advice at WEDI",
        dateOrCadence: "2026-10-06 12:00 PM to 2:00 PM",
        venue: "West Side Bazaar, 1432 Niagara Street, Buffalo, NY 14213",
      }),
      evidence: {
        name: "Business Law Advice at WEDI",
        date: "first Tuesday of the month",
        startTime: "12pm-2pm",
        endTime: "12pm-2pm",
        venue: "West Side Bazaar  \n1432 Niagara Street  \nBuffalo, NY 14213",
      },
    });
  });

  it("says plainly when a page needs AI and Jev is not configured", async () => {
    const url = "https://org.example.org/events";
    const { preview } = await detectAndPreview(url, {
      [url]: "<main><p>Monthly meetups, details soon.</p></main>",
    });

    expect(preview).toMatchObject({
      format: "page",
      aiUnavailable: true,
      events: [],
    });
  });

  it("refuses private and loopback addresses before connecting", async () => {
    for (const url of [
      "https://127.0.0.1/events",
      "https://169.254.169.254/latest/meta-data",
      "https://localhost/events",
      "https://[::1]/events",
    ]) {
      await expect(publicFetcher(url)).rejects.toThrow(
        /only public web addresses/,
      );
    }
    await expect(
      detectEventSource("https://10.0.0.8/events", {
        now: NOW,
        fetcher: publicFetcher,
      }),
    ).rejects.toThrow();
  });
});
