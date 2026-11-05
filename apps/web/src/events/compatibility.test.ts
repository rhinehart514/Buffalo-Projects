// @vitest-environment node
import { presenceCalendar, presenceMarkSchema } from "@/presence/model";
import { createHash } from "node:crypto";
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
import { buildCalendarFeed } from "../../app/(utilities)/events/_components/calendar-feed";
import { buildWeeklyNightCalendar } from "@/incubator/weeklyNightCalendar";
import { buildOpeningNightCalendar } from "@/incubator/openingNightCalendar";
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
const hashText = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const digest = <T>(value: T) => hashText(JSON.stringify(value));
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

// Compatibility fingerprints captured from the implementations at 7ef2bc718.
describe("event wire compatibility", () => {
  it("preserves fixture acquisition records and IDs byte for byte", async () => {
    const records = await fixtureRecords();
    expect(records.flat()).toHaveLength(58);
    expect(digest(records)).toBe(
      "d5ebbe943f3c7a3a644f240d0535b263b1e0738cf0197181a14e10b7c70c2491",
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
    expect(digest(identities)).toBe(
      "24b2d56462b493bbb674e9cf9e8f83fd0fd2b8abc2e7bc7e508157900cd3f154",
    );
    expect(digest(series)).toBe(
      "d12b3e6475eb3ebe0687d222f4aa0ab45d5a9ee19ce1d498a0ef9c2ac60ceea6",
    );
    expect(hashText(calendar)).toBe(
      "8d24ca59e365aa08672dba14343c14db6342269990196e3501f441adb3da83ad",
    );
    expect(hashText(buildWeeklyNightCalendar())).toBe(
      "09dd399f9e0bc979dd72a5db6772e7981ccbdff7a06eeeb52942ea44c2f07cbd",
    );
    expect(hashText(buildOpeningNightCalendar())).toBe(
      "f39625327639607ba8d02b78646dd7efb669e89db30c4d6a54d1926045f04727",
    );
  });
  it("preserves private presence calendar bytes including Unicode folding", () => {
    const mark = presenceMarkSchema.parse({
      uid: "fixture",
      eventId: "fixture-night",
      date: "2026-11-05",
      eventName: "🎉 Café’s maker night " + "Buffalo ".repeat(15),
      eventPath: "/events/fixture-night",
      host: "Fixture organizer",
      venue: "469 Franklin, Buffalo, NY",
      projectRepo: null,
      projectTitle: null,
      projectUrl: null,
      visible: true,
      createdAt: "2026-11-01T12:00:00Z",
      updatedAt: "2026-11-01T12:00:00Z",
    });
    expect(
      hashText(
        presenceCalendar(
          [mark],
          "https://buffaloprojects.com",
          new Date("2026-11-05T12:00:00Z"),
        ),
      ),
    ).toBe("b3936dd66f823af36fc2a27a4af3ed6a5d83943a332d137595259045af58c15c");
  });
});
