import { describe, expect, it } from "vitest";

import { eventClashes, type BenchmarkEvent } from "./benchmarks";

function event(
  id: string,
  host: string,
  dates: string[],
  inPerson = true,
): BenchmarkEvent {
  return {
    id,
    occurrenceDates: dates,
    organization: { id: `organization:${host}`, name: host },
    place: inPerson ? { id: `place:${id}`, label: "Buffalo, NY" } : null,
  };
}

function listed(events: BenchmarkEvent[]) {
  return { events: events.map((occurrence) => ({ recordId: occurrence.id })) };
}

describe("event clashes", () => {
  const today = "2026-10-01";
  const others = ["a", "b", "c", "d", "e"].map((host, index) =>
    event(`${host}-1`, host, [`2026-10-1${index}`]),
  );

  it("counts in-person nights shared with another host", () => {
    const own = [
      event("own-1", "own", ["2026-10-10", "2026-10-20"]),
      event("own-2", "own", ["2026-10-11"]),
    ];
    expect(eventClashes(listed(own), [...own, ...others], today)).toEqual({
      shared: 2,
      total: 3,
      othersShare: 0.4,
    });
  });

  it("ignores online events, past nights, and one host's own overlaps", () => {
    const own = [
      event("own-1", "own", ["2026-09-01", "2026-10-20", "2026-10-21"]),
      event("own-2", "own", ["2026-10-20"]),
      event("own-online", "own", ["2026-10-12"], false),
    ];
    const online = event("online", "f", ["2026-10-21"], false);
    expect(
      eventClashes(listed(own), [...own, ...others, online], today),
    ).toEqual({ shared: 0, total: 2, othersShare: 0 });
  });

  it("says nothing for a single night", () => {
    const own = [event("own-1", "own", ["2026-10-10"])];
    expect(eventClashes(listed(own), [...own, ...others], today)).toBeNull();
  });
});
