import { describe, expect, it } from "vitest";

import {
  changedSinceSaved as compare,
  type SavedWatch,
  watchListing,
  watchOf,
} from "./changedSinceSaved";

function event(when: string, venue: string) {
  return watchOf({
    kind: "event",
    locationLabel: venue,
    facts: [when, venue],
  });
}

function organization(openings: { id: string; deadline: string | null }[]) {
  return watchOf({ kind: "job", locationLabel: "", facts: [], openings });
}

const changedSinceSaved = (
  saved: SavedWatch,
  current: SavedWatch | null,
  roleClosed = (_id: string) => true,
) => compare(saved, current, roleClosed);

describe("changedSinceSaved", () => {
  it("doesn't call a role closed when its source couldn't be read", () => {
    const openings = [
      { id: "a", deadline: null },
      { id: "b", deadline: null },
    ];
    expect(
      changedSinceSaved(
        { kind: "job", openings },
        organization([{ id: "a", deadline: null }]),
        () => false,
      ),
    ).toEqual([]);
  });

  it("says a program's opening date moved, and nothing for a save without one", () => {
    const opens = (opensAt: string | null) =>
      watchListing("funding", { date: null, detail: null, opensAt });
    expect(changedSinceSaved(opens("2027-01-11"), opens("2027-01-20"))).toEqual(
      ["opens later"],
    );
    expect(changedSinceSaved(opens(null), opens("2027-01-20"))).toEqual([]);
  });

  const savedEvent: SavedWatch = {
    kind: "event",
    when: "Fri, Dec 18, 6 PM",
    venue: "Silo City",
  };

  it("says nothing when the event is as saved", () => {
    expect(
      changedSinceSaved(savedEvent, event("Fri, Dec 18, 6 PM", "Silo City")),
    ).toEqual([]);
  });

  it("names a new time and a new place", () => {
    expect(
      changedSinceSaved(savedEvent, event("Sat, Dec 19, 7 PM", "Canalside")),
    ).toEqual(["new time", "new place"]);
  });

  it("says nothing when only the words for a time, pay or an amount changed", () => {
    expect(
      changedSinceSaved(
        { ...savedEvent, when: "2026-12-18 6:00 PM to 8:00 PM" },
        event("2026-12-18 6 PM - 8 PM", "Silo City"),
      ),
    ).toEqual([]);
    for (const [kind, was, now] of [
      ["job", "$24.50–30/hr", "$24.50 to $30 an hour"],
      ["funding", "Up to $25,000", "Up to $25K"],
    ] as const) {
      expect(
        changedSinceSaved(
          watchListing(kind, { date: null, detail: was }),
          watchListing(kind, { date: null, detail: now }),
        ),
        kind,
      ).toEqual([]);
    }
  });

  it("counts new and closed roles and a closing date that moved earlier", () => {
    const saved: SavedWatch = {
      kind: "job",
      openings: [
        { id: "a", deadline: "2027-01-31" },
        { id: "b", deadline: null },
      ],
    };
    expect(
      changedSinceSaved(
        saved,
        organization([
          { id: "a", deadline: "2027-01-10" },
          { id: "c", deadline: null },
          { id: "d", deadline: null },
        ]),
      ),
    ).toEqual(["2 new roles", "1 role closed", "closes sooner"]);
  });

  it("says closes later when a date moves out, and nothing when roles are the same", () => {
    const saved: SavedWatch = {
      kind: "job",
      openings: [{ id: "a", deadline: "2027-01-10" }],
    };
    expect(
      changedSinceSaved(
        saved,
        organization([{ id: "a", deadline: "2027-02-01" }]),
      ),
    ).toEqual(["closes later"]);
    expect(
      changedSinceSaved(
        saved,
        organization([{ id: "a", deadline: "2027-01-10" }]),
      ),
    ).toEqual([]);
  });

  it("says when one job or program closes sooner, or states a new figure", () => {
    const saved = watchListing("job", { date: "2027-01-31", detail: null });
    expect(
      changedSinceSaved(
        saved,
        watchListing("job", { date: "2027-01-10", detail: "$24/hr" }),
      ),
    ).toEqual(["closes sooner", "new pay"]);
    expect(changedSinceSaved(saved, saved)).toEqual([]);
  });

  it("never compares a save with a record of another kind", () => {
    expect(changedSinceSaved(savedEvent, organization([]))).toEqual([]);
  });
});
