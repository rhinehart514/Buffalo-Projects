import { describe, expect, it, vi } from "vitest";

import { GET } from "./route";

vi.mock("@/cohorts/sessions", () => ({
  listPublishedCohortSessions: vi.fn(async () => []),
}));

describe("GET /events/calendar.ics", () => {
  it("serves the public event calendar with cache and download metadata", async () => {
    const response = await GET();
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/calendar; charset=utf-8",
    );
    expect(response.headers.get("content-disposition")).toBe(
      'inline; filename="buffalo-events.ics"',
    );
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=60, must-revalidate",
    );
    expect(body).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(body).toMatch(/\r\nEND:VCALENDAR\r\n$/);
  });
});
