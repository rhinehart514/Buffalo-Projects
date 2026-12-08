import { describe, expect, it, vi } from "vitest";

import {
  createCalendarFeedRoute,
  holidayEvents,
} from "../_components/calendar-route";

import { findHolidayTheme, themeWindow } from "@/events/holidays";
import { getPublicEvents } from "@/events/publicIndex";
import { findEventTopic } from "@/events/topics";

describe("GET /events/calendar.ics", () => {
  it("serves the public event calendar with cache and download metadata", async () => {
    const response = await createCalendarFeedRoute(async () => [])(
      new Request("https://buffaloprojects.com/events/calendar.ics"),
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/calendar; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toBe(
      'inline; filename="buffalo-events.ics"',
    );
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
    );
    expect(body).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(body).toMatch(/\r\nEND:VCALENDAR\r\n$/);
  });
});

describe("GET /events/calendar.ics?topic=", () => {
  it("narrows the feed to one topic and leaves out cohort sessions", async () => {
    const listSessions = vi.fn(async () => []);
    const response = await createCalendarFeedRoute(listSessions)(
      new Request("https://buffaloprojects.com/events/calendar.ics?topic=tech"),
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(listSessions).not.toHaveBeenCalled();
    expect(response.headers.get("content-disposition")).toBe(
      'inline; filename="buffalo-tech-events.ics"',
    );
    expect(body).toContain("X-WR-CALNAME:Tech & AI Events in Buffalo\r\n");
    const tech = findEventTopic("tech")!;
    const listed = new Set(
      [...body.matchAll(/^UID:(.+)-\d{4}-\d{2}-\d{2}@/gmu)].map(([, id]) => id),
    );
    const outside = getPublicEvents().filter((event) => !tech.matches(event));
    expect(outside.filter((event) => listed.has(event.id))).toEqual([]);
  });

  it("returns 404 for a topic that does not exist", async () => {
    const response = await createCalendarFeedRoute(async () => [])(
      new Request(
        "https://buffaloprojects.com/events/calendar.ics?topic=kids-and-family",
      ),
    );
    expect(response.status).toBe(404);
  });
});

describe("GET /events/calendar.ics?holiday=", () => {
  it("narrows the feed to one holiday roundup and leaves out cohort sessions", async () => {
    const listSessions = vi.fn(async () => []);
    const response = await createCalendarFeedRoute(listSessions)(
      new Request(
        "https://buffaloprojects.com/events/calendar.ics?holiday=christmas",
      ),
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(listSessions).not.toHaveBeenCalled();
    expect(response.headers.get("content-disposition")).toBe(
      'inline; filename="buffalo-christmas-events.ics"',
    );
    // ICS escapes the title's comma.
    expect(body).toContain(
      `X-WR-CALNAME:${findHolidayTheme("christmas")!.searchTitle.replaceAll(",", "\\,")}`,
    );
  });

  it("returns 404 for a holiday that does not exist", async () => {
    const response = await createCalendarFeedRoute(async () => [])(
      new Request(
        "https://buffaloprojects.com/events/calendar.ics?holiday=arbor-day",
      ),
    );
    expect(response.status).toBe(404);
  });
});

describe("holidayEvents", () => {
  it("keeps a multi-day event that starts before the window and runs into it", () => {
    const theme = findHolidayTheme("holiday-lights")!;
    const today = "2026-11-01";
    const window = themeWindow(theme, today);
    const base = getPublicEvents()[0]!;
    const lights = {
      ...base,
      id: "lights-fixture",
      name: "Holiday lights drive-through",
      description: "Holiday lights display",
      occurrenceDates: ["2026-10-01"],
      rangeEndDate: window.start,
    };
    expect(theme.matches(lights)).toBe(true);
    const [kept] = holidayEvents(theme, [lights], today);
    expect(kept?.occurrenceDates).toEqual(["2026-10-01"]);
  });
});
