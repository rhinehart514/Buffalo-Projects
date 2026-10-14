import { describe, expect, it } from "vitest";

import { createCalendarFeedRoute } from "../_components/calendar-route";

describe("GET /events/calendar.ics", () => {
  it("serves the public event calendar with cache and download metadata", async () => {
    const response = await createCalendarFeedRoute(async () => [])();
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
