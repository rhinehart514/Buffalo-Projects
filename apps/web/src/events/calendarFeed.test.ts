import { describe, expect, it } from "vitest";

import { buildCalendarFeed } from "./calendarFeed";

type CalendarRecord = Parameters<typeof buildCalendarFeed>[0][number];
const GENERATED_AT = "2026-10-30T15:24:38.042Z";

function event(
  id: string,
  dateOrCadence: string,
  overrides: Partial<CalendarRecord> = {},
): CalendarRecord {
  return {
    id,
    name: `Event ${id}`,
    dateOrCadence,
    host: "Independent organizer",
    venue: "Buffalo, NY",
    sourceUrl: `https://organizer.example/events/${id}`,
    startDate: null,
    ...overrides,
  };
}

const unfold = (feed: string) => feed.replace(/\r\n[ \t]/g, "");

describe("buildCalendarFeed", () => {
  it("publishes only dated upcoming occurrences with stable public IDs, ordered by date", () => {
    const feed = buildCalendarFeed(
      [
        event("later", "2026-11-10"),
        event("undated", "Every Tuesday"),
        event("past", "2026-10-29"),
        event("today", "2026-10-30"),
      ],
      "2026-10-30",
      GENERATED_AT,
    );
    expect(feed.match(/^UID:.+$/gm)).toEqual([
      "UID:today-2026-10-30@buffaloprojects.com",
      "UID:later-2026-11-10@buffaloprojects.com",
    ]);
    expect(feed).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(feed).toMatch(/\r\nEND:VCALENDAR\r\n$/);
    expect(feed).toContain(
      "X-WR-CALNAME:Events in Buffalo (Buffalo Projects)\r\n",
    );
  });

  it("preserves Buffalo wall times across the DST change and credits the organizer's source", () => {
    const feed = unfold(
      buildCalendarFeed(
        [event("session", "2026-10-30; 2026-11-06 6:00 PM to 8:00 PM")],
        "2026-10-30",
        GENERATED_AT,
      ),
    );
    expect(feed).toContain("DTSTART;TZID=America/New_York:20261030T180000\r\n");
    expect(feed).toContain("DTEND;TZID=America/New_York:20261030T200000\r\n");
    expect(feed).toContain("DTSTART;TZID=America/New_York:20261106T180000\r\n");
    expect(feed).toContain("DTEND;TZID=America/New_York:20261106T200000\r\n");
    expect(feed).toContain(
      "DESCRIPTION:Hosted by Independent organizer\\nSource: https://organizer.example/events/session\\nListed on Buffalo Projects: https://buffaloprojects.com/events/session\r\n",
    );
    expect(feed).toContain("URL:https://organizer.example/events/session\r\n");
  });

  it("uses the supplied snapshot time for every event rather than the current clock", () => {
    const feed = buildCalendarFeed(
      [event("a", "2026-11-01"), event("b", "2026-11-02")],
      "2026-10-30",
      GENERATED_AT,
    );
    expect(feed.match(/^DTSTAMP:.+$/gm)).toEqual([
      "DTSTAMP:20261030T152438Z",
      "DTSTAMP:20261030T152438Z",
    ]);
    expect(() => buildCalendarFeed([], "2026-10-30", "invalid")).toThrow(
      "valid generatedAt",
    );
  });

  it("keeps an ongoing all-day range and gives it an exclusive end across a month boundary", () => {
    const feed = buildCalendarFeed(
      [event("festival", "2026-10-30 to 2026-11-02")],
      "2026-11-01",
      GENERATED_AT,
    );
    expect(feed.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(feed).toContain("DTSTART;VALUE=DATE:20261030\r\n");
    expect(feed).toContain("DTEND;VALUE=DATE:20261103\r\n");
  });

  it("emits a separate VEVENT for each remaining date in a series", () => {
    const feed = buildCalendarFeed(
      [event("series", "2026-10-20; 2026-11-03; 2026-11-17")],
      "2026-11-01",
      GENERATED_AT,
    );
    expect(feed.match(/^UID:.+$/gm)).toEqual([
      "UID:series-2026-11-03@buffaloprojects.com",
      "UID:series-2026-11-17@buffaloprojects.com",
    ]);
    expect(feed).not.toContain("20261020");
  });

  it("escapes source text and folds Unicode at 75 UTF-8 bytes without losing characters", () => {
    const name = `Café 🎉, makers; bring \\ tools\n${"Buffalo 🎉 ".repeat(20)}`;
    const feed = buildCalendarFeed(
      [event("unicode", "2026-11-01", { name })],
      "2026-10-30",
      GENERATED_AT,
    );
    expect(unfold(feed)).toContain(
      `SUMMARY:Café 🎉\\, makers\\; bring \\\\ tools\\n${"Buffalo 🎉 ".repeat(20)}\r\n`,
    );
    expect(feed).not.toContain("�");
    for (const line of feed.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});
