import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import type { CollectorFetcher } from "@/jobs/collectors/types";
import type { createStructuredResponse } from "@/services/openaiClient";

import type { PageEvents } from "./pageEvents";
import {
  calendarCandidates,
  dataSourceId,
  detectEventSource,
  feedForDetectedSource,
  previewEventSource,
  publicFetcher,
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
  create?: typeof createStructuredResponse,
) {
  const { fetcher, requested } = fetcherFor(pages);
  const options = { now: NOW, fetcher, create };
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

afterEach(() => {
  vi.unstubAllEnvs();
});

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

  it("uses schema.org Event markup when there is no feed", async () => {
    const url = "https://hardware.example.org/events";
    const { detected, preview } = await detectAndPreview(url, {
      [url]: fixture("jsonld-events.html"),
    });

    expect(detected.format).toBe("jsonld");
    expect(preview.events).toHaveLength(2);
    expect(preview.events[0]?.record.host).toBe("Test Organizer");
  });

  it("falls back to AI page reading and shows the quote behind each field", async () => {
    const feedUrl =
      "https://www3.erie.gov/businesshub/call-action-community-business-events";
    const answer: PageEvents = {
      events: [
        {
          name: {
            value: "Business Law Advice at WEDI",
            quote: "Business Law Advice at WEDI",
          },
          dates: [],
          monthlyRule: {
            value: { ordinal: 1, weekday: "tuesday" },
            quote: "every first Tuesday of the month",
          },
          startTime: { value: "12:00", quote: "12pm-2pm" },
          endTime: { value: "14:00", quote: "12pm-2pm" },
          venue: { value: "West Side Bazaar", quote: "West Side Bazaar" },
          url: { value: null, quote: null },
        },
      ],
    };
    let calls = 0;
    // A fake model: the schema it was asked for parses the canned answer.
    const create: typeof createStructuredResponse = async (request) => {
      calls += 1;
      return {
        output: request.schema.parse(answer),
        usage: {
          inputTokens: 1,
          outputTokens: 1,
          totalTokens: 2,
          model: "gpt-5.6-luna",
        },
      };
    };

    const { detected, preview } = await detectAndPreview(
      feedUrl,
      { [feedUrl]: fixture("erie-business-events.html") },
      create,
    );

    expect(detected.format).toBe("page");
    expect(calls).toBe(1);
    expect(preview.aiUnavailable).toBe(false);
    expect(preview.events[0]).toEqual({
      record: expect.objectContaining({
        name: "Business Law Advice at WEDI",
        dateOrCadence: "2026-10-06 12:00 PM to 2:00 PM",
      }),
      evidence: {
        name: "Business Law Advice at WEDI",
        date: "every first Tuesday of the month",
        startTime: "12pm-2pm",
        endTime: "12pm-2pm",
        venue: "West Side Bazaar",
      },
    });
  });

  it("says plainly when a page needs AI and no key is configured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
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
