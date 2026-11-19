import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { EVENT_FEEDS, type EventFeed } from "./feeds";
import { HOLIDAY_THEMES } from "./holidays";
import { parseTribeEvents, readTribePage } from "./tribe";

/**
 * Recorded responses (trimmed to a few events each) from the calendars added
 * on November 19, 2026, read with the collector's own user agent.
 */
const NOW = new Date("2026-11-19T17:00:00Z");
const fixture = (name: string) =>
  readTribePage(
    readFileSync(
      `src/events/__fixtures__/holiday-sources/${name}.json`,
      "utf8",
    ),
  );
function feed(id: string): EventFeed {
  const found = EVENT_FEEDS.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Missing feed ${id}`);
  }
  return found;
}
function read(id: string, name: string) {
  return parseTribeEvents([fixture(name)], feed(id), NOW);
}
function themesOf(record: {
  name: string;
  type: string;
  description: string | null;
}) {
  return HOLIDAY_THEMES.filter((theme) =>
    theme.matches({ ...record, admission: undefined }),
  ).map((theme) => theme.slug);
}

describe("holiday-season calendars (November 19, 2026)", () => {
  it("reads Buffalo Place's downtown tree lighting and holiday markets", () => {
    const { records, rejected } = read("tribe-buffalo-place", "buffalo-place");
    expect(rejected).toEqual([]);
    const byName = new Map(records.map((record) => [record.name, record]));
    const tree = [...byName.values()].find((record) =>
      /Tree Lighting/.test(record.name),
    );
    expect(tree).toMatchObject({
      dateOrCadence: "2026-12-05 5:00 PM to 8:00 PM",
      venue: expect.stringContaining("Rotary Rink"),
      sourceUrl: expect.stringMatching(/^https:\/\/news\.buffaloplace\.com\//),
    });
    expect(themesOf(tree!)).toContain("tree-lightings");
    const market = [...byName.values()].find((record) =>
      /Holiday Market/.test(record.name),
    );
    expect(themesOf(market!)).toContain("holiday-markets");
    const christkindl = [...byName.values()].find((record) =>
      /Christkindlmarkt/.test(record.name),
    );
    expect(themesOf(christkindl!)).toContain("holiday-markets");
  });

  it("reads the Jewish Federation's Chanukah events into the Hanukkah page", () => {
    const { records } = read(
      "tribe-buffalo-jewish-federation",
      "buffalo-jewish-federation",
    );
    expect(records.length).toBeGreaterThanOrEqual(5);
    const chanukah = records.filter((record) => /Chanukah/.test(record.name));
    expect(chanukah.length).toBeGreaterThanOrEqual(3);
    for (const record of chanukah) {
      expect(themesOf(record)).toContain("hanukkah");
      expect(record.sourceUrl).toMatch(
        /^https:\/\/buffalojewishfederation\.org\//,
      );
    }
  });

  it("reads only Lancaster's village events, not board meetings or court dates", () => {
    const { records, notRelevantCount } = read(
      "tribe-lancaster-village",
      "lancaster-village",
    );
    expect(records.map((record) => record.name).sort()).toEqual([
      "2026 Lancaster Lights the Night",
      "Dare to Repair Cafe 2027",
      "Last Night Lancaster 2026",
    ]);
    expect(notRelevantCount).toBe(3);
    const lights = records.find((record) =>
      /Lights the Night/.test(record.name),
    );
    expect(themesOf(lights!)).toContain("tree-lightings");
  });

  it("reads Clarence Chamber's first page and keeps its holiday events", () => {
    const source = feed("tribe-clarence-chamber");
    expect(source.firstPageOnly).toBe(true);
    const { records } = read("tribe-clarence-chamber", "clarence-chamber");
    expect(records).toHaveLength(4);
    expect(
      records.every((record) =>
        record.sourceUrl.startsWith("https://clarencechamber.org/"),
      ),
    ).toBe(true);
    expect(
      records.find((record) => /Breakfast with Sa/.test(record.name)),
    ).toBeTruthy();
  });

  it.each([
    ["tribe-feedmore-wny", "feedmore-wny", 3],
    ["tribe-wny-prism", "wny-prism", 4],
  ])("reads %s", (id, name, minimum) => {
    const { records, rejected } = read(id, name);
    expect(rejected).toEqual([]);
    expect(records.length).toBeGreaterThanOrEqual(minimum);
    expect(
      records.every((record) => record.sourceUrl.startsWith("https://")),
    ).toBe(true);
  });

  it("keeps every new source to a reviewed host and a polite pace", () => {
    for (const id of [
      "tribe-buffalo-place",
      "tribe-buffalo-jewish-federation",
      "tribe-lancaster-village",
      "tribe-clarence-chamber",
      "tribe-feedmore-wny",
      "tribe-wny-prism",
    ]) {
      const source = feed(id);
      expect(source.url).toMatch(
        /^https:\/\/[^/]+\/wp-json\/tribe\/events\/v1\/events$/,
      );
      expect(source.allowedHosts).toEqual([new URL(source.url).host]);
    }
    expect(feed("tribe-lancaster-village").crawlDelaySeconds).toBe(10);
  });
});
