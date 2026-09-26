import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import type { EventFeed } from "./feeds";
import { hasJsonLdEvents, parseJsonLdEvents } from "./jsonLd";

const html = readFileSync(
  resolve(process.cwd(), "src/events/__fixtures__/jsonld-events.html"),
  "utf8",
);
const feed: EventFeed = {
  id: "source-hardware",
  organization: "Buffalo Hardware Collective",
  format: "jsonld",
  url: "https://hardware.example.org/events",
  allowedHosts: ["hardware.example.org"],
  scope: "wny-or-online",
  relevance: "all",
  defaults: {
    eventFamily: "Buffalo Hardware Collective",
    type: "hardware meetup",
    audience: "makers",
  },
};
const NOW = new Date("2026-09-25T12:00:00Z");

describe("schema.org Event reader", () => {
  it("treats zone-less JSON-LD times as Buffalo wall time", () => {
    const floating =
      '<script type="application/ld+json">{"@type":"Event","name":"Maker Night","startDate":"2026-10-01T18:00","endDate":"2026-10-01T20:00","location":"Buffalo, NY"}</script>';
    const result = parseJsonLdEvents(floating, feed, NOW);
    expect(result.records[0]).toMatchObject({
      startDate: "2026-10-01",
      dateOrCadence: "2026-10-01 6:00 PM to 8:00 PM",
    });
  });
  it("reads events from @graph and counts what it does not publish", () => {
    const result = parseJsonLdEvents(html, feed, NOW);

    expect(result.records).toEqual([
      expect.objectContaining({
        id: "hardware-night-pcb-show-and-tell-2026-10-14",
        name: "Hardware Night: PCB Show and Tell",
        dateOrCadence: "2026-10-14 6:00 PM to 8:00 PM",
        venue: "The Foundry, 298 Northampton St, Buffalo, NY",
        sourceUrl: "https://hardware.example.org/events/pcb-show-and-tell",
        host: "Buffalo Hardware Collective",
        type: "hardware meetup",
        startDate: "2026-10-14",
        feedId: "source-hardware",
      }),
      expect.objectContaining({
        name: "Remote Firmware Office Hours",
        dateOrCadence: "2026-10-20",
        venue: "Online",
        // The event URL is off the source's hosts, so it links the page.
        sourceUrl: "https://hardware.example.org/events",
      }),
    ]);
    expect(result.cancelledCount).toBe(1);
    expect(result.pastCount).toBe(1);
    expect(result.outOfScopeCount).toBe(1);
    expect(result.rejected).toEqual([]);
  });

  it("detects whether a page has Event markup at all", () => {
    expect(hasJsonLdEvents(html)).toBe(true);
    expect(
      hasJsonLdEvents(
        '<script type="application/ld+json">{"@type":"Organization"}</script>',
      ),
    ).toBe(false);
  });
});
