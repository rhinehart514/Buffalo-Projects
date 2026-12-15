import { describe, expect, it } from "vitest";

import {
  changedSinceSaved,
  type SavedWatch,
  type WatchedItem,
} from "./changedSinceSaved";

function event(when: string, venue: string): WatchedItem {
  return { kind: "event", locationLabel: venue, facts: [when, venue] };
}

function organization(
  openings: { id: string; deadline: string | null }[],
): WatchedItem {
  return { kind: "job", locationLabel: "", facts: [], openings };
}

describe("changedSinceSaved", () => {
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

  it("never compares a save with a record of another kind", () => {
    expect(changedSinceSaved(savedEvent, organization([]))).toEqual([]);
  });
});
