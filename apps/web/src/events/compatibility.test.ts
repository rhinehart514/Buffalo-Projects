// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { parseIcsFeed } from "./ics";
import { parseJsonLdEvents } from "./jsonLd";
import { parseSquarespaceEvents } from "./squarespace";
import { readPageEvents } from "./pageEvents";
import { EVENT_FEEDS, type EventFeed } from "./feeds";
import { buildPublishedEventsSnapshot } from "./pipeline";
import { listEventSeries } from "./series";
import { buildCalendarFeed } from "./calendarFeed";
import { buildWeeklyNightCalendar } from "@/incubator/weeklyNightCalendar";
import { fileExtractionCache } from "@/services/groundedExtraction";
import {
  PAGE_FIXTURES,
  PAGE_FIXTURE_NOW,
  PAGE_RECORDINGS_DIR,
  fixtureMarkdown,
} from "../../tests/fixtures/events/pages/fixtures";

const NOW = new Date("2026-09-25T12:00:00Z");
const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "src/events/__fixtures__", name), "utf8");
const feed = (id: string) => EVENT_FEEDS.find((item) => item.id === id)!;
/** Compared with a file, so a change shows what changed; update it with `vitest -u`. */
const wire = (name: string) => `./__fixtures__/wire/${name}`;
const lines = <T>(values: readonly T[]) =>
  `${values.map((value) => JSON.stringify(value)).join("\n")}\n`;
const inputs = [
  ["luma.ics", "luma-techbuffalo"],
  ["meetup.ics", "meetup-buffalo-code-coffee"],
  ["ub-calendar.ics", "ub-calendar"],
  ["libcal.ics", "libcal-buffalo-erie-library"],
] as const;
const jsonFeed: EventFeed = {
  ...feed("luma-techbuffalo"),
  id: "json-compatibility",
  format: "jsonld",
  url: "https://example.org/events",
  allowedHosts: ["example.org"],
  scope: "all",
};

async function fixtureRecords() {
  const records = inputs.map(
    ([file, id]) => parseIcsFeed(fixture(file), feed(id), NOW).records,
  );
  records.push(
    parseSquarespaceEvents(
      fixture("wnylc-events.html"),
      feed("squarespace-wnylc"),
      NOW,
    ).records,
  );
  records.push(
    parseJsonLdEvents(fixture("jsonld-events.html"), jsonFeed, NOW).records,
  );
  const cache = fileExtractionCache(PAGE_RECORDINGS_DIR);
  const pages = await Promise.all(
    PAGE_FIXTURES.map(
      async (item) =>
        (
          await readPageEvents({
            markdown: fixtureMarkdown(item),
            feed: item.feed,
            now: PAGE_FIXTURE_NOW,
            run: null,
            cache,
          })
        ).result.records,
    ),
  );
  records.push(...pages);
  return records;
}

describe("event wire compatibility", () => {
  it("preserves fixture acquisition records and IDs byte for byte", async () => {
    const records = await fixtureRecords();
    expect(records.flat()).toHaveLength(58);
    await expect(lines(records.flat())).toMatchFileSnapshot(
      wire("records.txt"),
    );
  });
  it("preserves publication identities, series URLs, and calendar bytes", async () => {
    const records = await fixtureRecords();
    const options = {
      generatedAt: "2026-09-25T12:00:00.000Z",
      today: "2026-09-25",
    };
    const snapshot = buildPublishedEventsSnapshot(records.flat(), options);
    const identities = snapshot.events.map((event) => [
      event.id,
      event.seriesId,
    ]);
    const series = listEventSeries(snapshot.events, options.today).map(
      (item) => [item.key, item.slug],
    );
    const calendar = buildCalendarFeed(
      snapshot.events,
      options.today,
      options.generatedAt,
    );
    await expect(lines(identities)).toMatchFileSnapshot(wire("identities.txt"));
    await expect(lines(series)).toMatchFileSnapshot(wire("series.txt"));
    await expect(calendar.replaceAll("\r\n", "\n")).toMatchFileSnapshot(
      wire("calendar.txt"),
    );
    expect(calendar.replaceAll("\r\n", "")).not.toContain("\n");
    // Subscribers' calendars know the night by its id, day and hour.
    const night = buildWeeklyNightCalendar();
    expect(night).toContain(
      "UID:cohorts-weekly-night-2026@buffaloprojects.com",
    );
    expect(night).toContain("RRULE:FREQ=WEEKLY;BYDAY=TU");
    expect(
      night.split("\r\n").filter((line) => Buffer.byteLength(line) > 75),
    ).toEqual([]);
  });
});
