import { describe, expect, it } from "vitest";

import {
  endedEventInSearch,
  findEndedEvent,
  listEndedEventsForSitemap,
} from "./endedEvent";
import { endedEventStructuredData } from "./eventStructuredData";
import { eventPageDescriptors } from "./pageDescriptors";
import type { EventSourceRecord } from "./schema";

import type { FirstSeenEntries } from "@/changes/firstSeen";

const today = "2026-11-19";

const ledger: FirstSeenEntries = {
  "blue-october-foiled-2026-11-11": {
    firstSeenAt: "2026-10-01T12:00:00.000Z",
    removedAt: "2026-11-12T12:00:00.000Z",
    ended: {
      host: "Buffalo RiverWorks",
      name: "Blue October",
      venue: "Buffalo RiverWorks, 359 Ganson St, Buffalo, NY 14203",
      sourceUrl: "https://example.org/blue-october",
    },
  },
  "old-talk-2026-10-01": {
    firstSeenAt: "2026-09-01T12:00:00.000Z",
    removedAt: "2026-10-02T12:00:00.000Z",
    ended: { host: "BootSector", name: "Old Talk" },
  },
  "folded-2026-10-27": {
    firstSeenAt: "2026-10-25T12:00:00.000Z",
    removedAt: "2026-10-28T12:00:00.000Z",
  },
  "withdrawn-2026-12-01": {
    firstSeenAt: "2026-10-25T12:00:00.000Z",
    removedAt: "2026-10-28T12:00:00.000Z",
    ended: { host: "BootSector", name: "Withdrawn" },
  },
};

const record = {
  id: "kept-show-2026-11-05",
  name: "Kept Show",
  host: "Shea's",
  venue: "Shea's Buffalo",
  sourceUrl: "https://example.org/kept",
  dateOrCadence: "2026-11-05 7:00 PM",
  startDate: "2026-11-05",
} as EventSourceRecord;

const context = { today, records: [record], ledger };

describe("findEndedEvent", () => {
  it("answers from the ledger with the facts it kept", () => {
    expect(findEndedEvent("blue-october-foiled-2026-11-11", context)).toEqual({
      id: "blue-october-foiled-2026-11-11",
      name: "Blue October",
      host: "Buffalo RiverWorks",
      date: "2026-11-11",
      venue: "Buffalo RiverWorks, 359 Ganson St, Buffalo, NY 14203",
      sourceUrl: "https://example.org/blue-october",
      leftAt: "2026-11-12T12:00:00.000Z",
    });
  });

  it("answers with only the name, host and date when nothing else was kept", () => {
    expect(findEndedEvent("old-talk-2026-10-01", context)).toMatchObject({
      name: "Old Talk",
      date: "2026-10-01",
      venue: null,
      sourceUrl: null,
    });
  });

  it("answers from a kept record whose date has passed", () => {
    expect(findEndedEvent("kept-show-2026-11-05", context)).toMatchObject({
      name: "Kept Show",
      venue: "Shea's Buffalo",
      sourceUrl: "https://example.org/kept",
      date: "2026-11-05",
    });
  });

  it("says nothing for withdrawn, unfolded or unknown ids", () => {
    expect(findEndedEvent("withdrawn-2026-12-01", context)).toBeNull();
    expect(findEndedEvent("folded-2026-10-27", context)).toBeNull();
    expect(findEndedEvent("never-published-2026-10-27", context)).toBeNull();
    expect(
      findEndedEvent("kept-show-2026-11-05", {
        ...context,
        today: "2026-11-05",
      }),
    ).toBeNull();
  });
});

describe("ended events in the sitemap", () => {
  it("lists an ended event for three days, then drops it", () => {
    const listedOn = (day: string) =>
      listEndedEventsForSitemap({ ...context, today: day }).map(
        (event) => event.id,
      );
    expect(listedOn("2026-11-08")).toEqual(["kept-show-2026-11-05"]);
    expect(listedOn("2026-11-14")).toEqual(["blue-october-foiled-2026-11-11"]);
    expect(listedOn("2026-11-15")).toEqual([]);
    expect(endedEventInSearch("2026-11-11", "2026-11-14")).toBe(true);
    expect(endedEventInSearch("2026-11-11", "2026-11-15")).toBe(false);
  });

  it("never lists one with only a name and date", () => {
    expect(
      listEndedEventsForSitemap({ ...context, today: "2026-10-02" }),
    ).toEqual([]);
  });

  it("dates each entry by when the event left its source", () => {
    const pages = eventPageDescriptors({
      events: [],
      records: [record],
      today: "2026-11-13",
      firstSeen: ledger,
    });
    const blue = pages.find(
      (page) => page.path === "/events/blue-october-foiled-2026-11-11",
    );
    expect(blue?.lastModified).toBe("2026-11-12T12:00:00.000Z");
    expect(pages.some((page) => page.path.includes("old-talk"))).toBe(false);
  });
});

describe("endedEventStructuredData", () => {
  const input = {
    pageUrl:
      "https://buffaloprojects.com/events/blue-october-foiled-2026-11-11",
    name: "Blue October",
    host: "Buffalo RiverWorks",
    venue: "Buffalo RiverWorks, 359 Ganson St, Buffalo, NY 14203",
    date: "2026-11-11",
    sourceUrl: "https://example.org/blue-october",
  };

  it("keeps the start date in the past and claims no status", () => {
    const node = endedEventStructuredData(input);
    expect(node).toMatchObject({ "@type": "Event", startDate: "2026-11-11" });
    expect(node).not.toHaveProperty("eventStatus");
    expect(node).not.toHaveProperty("offers");
  });

  it("omits the Event node without an in-person venue", () => {
    expect(endedEventStructuredData({ ...input, venue: "" })).toBeNull();
    expect(endedEventStructuredData({ ...input, venue: "Zoom" })).toBeNull();
  });
});
