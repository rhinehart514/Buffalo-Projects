import { describe, expect, it } from "vitest";

import { eventsHref, eventsRoute } from "./eventsAddress";

const TODAY = "2026-12-21"; // a Monday

function route(path: string): string | null {
  const found = eventsRoute(new URL(path, "https://example.test"), TODAY);
  return found
    ? `${found.kind} ${found.url.pathname}${found.url.search}`
    : null;
}

describe("eventsRoute", () => {
  it("leaves plain /events, its own filters and other pages alone", () => {
    expect(route("/events")).toBeNull();
    expect(route("/events?only=builders&q=demo")).toBeNull();
    expect(route("/events/tech-night-2027-01-05?new=1")).toBeNull();
  });

  it("opens a later week from any of its days, filters kept", () => {
    expect(route("/events?week=2027-01-04&only=builders")).toBe(
      "rewrite /events/week/2027-01-04?only=builders",
    );
    expect(route("/events?week=2027-01-07")).toBe(
      "rewrite /events/week/2027-01-04",
    );
  });

  it("drops this week, a past one, one too far out and nonsense", () => {
    for (const week of [
      "2026-12-24",
      "2026-11-30",
      "2028-01-03",
      "2027-02-31",
      "soon",
      "",
    ]) {
      expect(route(`/events?week=${week}&only=free`)).toBe(
        "redirect /events?only=free",
      );
    }
  });

  it("serves what was first listed this week at ?new=1", () => {
    expect(route("/events?new=1")).toBe("rewrite /events/new?new=1");
    expect(route("/events?new=")).toBe("redirect /events");
  });

  it("sends a cached page's own path back to the public address", () => {
    expect(route("/events/new")).toBe("redirect /events?new=1");
    expect(route("/events/week/2027-01-04?only=free")).toBe(
      "redirect /events?only=free&week=2027-01-04",
    );
  });
});

describe("eventsHref", () => {
  it("names a week and what to show in it", () => {
    expect(eventsHref({ week: "2027-01-04", only: "builders" })).toBe(
      "/events?week=2027-01-04&only=builders",
    );
    expect(eventsHref({})).toBe("/events");
  });
});
