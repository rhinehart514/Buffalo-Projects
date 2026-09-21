import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buffaloCalendarDate,
  getPublicEvent,
  isCalendarDate,
  listPublicEventSources,
  searchPublicEvents,
} from "../src/events/search.ts";

const NOW = new Date("2026-10-13T16:00:00Z");
const REVIEWED = "2026-09-21T12:00:00Z";
function event(patch = {}) {
  return {
    id: "fixture-build-night", name: "Build night", eventFamily: "Making",
    status: "scheduled", dateOrCadence: "October 13 and October 20",
    host: "Fixture organizer", venue: "Fixture workshop", audience: "Builders",
    sourceUrl: "https://example.org/build-night", checkedAt: REVIEWED,
    occurrenceDates: ["2026-10-13", "2026-10-20"], isRecurring: true,
    ...patch,
  };
}
function catalog(events = [event()], sourceRuns = []) {
  return { generatedAt: REVIEWED, events, sourceRuns };
}

test("returns source-backed dates without changing the review time", () => {
  const result = searchPublicEvents(catalog(), {}, NOW);
  assert.equal(result.events[0].source.reviewedAt, REVIEWED);
  assert.equal(result.coverage.snapshotReviewedAt, REVIEWED);
  assert.equal(result.coverage.queriedAt, NOW.toISOString());
  assert.equal(result.coverage.liveRevalidated, false);
});

test("does not expire Buffalo's current day at UTC midnight", () => {
  const now = new Date("2026-10-14T02:00:00Z");
  assert.equal(buffaloCalendarDate(now), "2026-10-13");
  assert.equal(searchPublicEvents(catalog(), {}, now).events[0].dates[0], "2026-10-13");
});

test("uses calendar days across the autumn DST transition", () => {
  assert.equal(buffaloCalendarDate(new Date("2026-11-01T05:30:00Z")), "2026-11-01");
  assert.equal(buffaloCalendarDate(new Date("2026-11-01T06:30:00Z")), "2026-11-01");
  assert.equal(buffaloCalendarDate(new Date("2026-11-02T04:30:00Z")), "2026-11-01");
});

test("rejects an invalid clock", () => {
  assert.throws(() => buffaloCalendarDate(new Date("invalid")), RangeError);
});

test("validates calendar dates, including leap years", () => {
  assert.equal(isCalendarDate("2028-02-29"), true);
  for (const value of ["2026-02-29", "2026-02-30", "2026-13-01", "2026-1-2", "yesterday"]) {
    assert.equal(isCalendarDate(value), false);
  }
});

test("filters both inclusive date bounds", () => {
  assert.deepEqual(searchPublicEvents(catalog(), { from: "2026-10-20", through: "2026-10-20" }, NOW).events[0].dates, ["2026-10-20"]);
});

test("clamps a historical lower bound to today", () => {
  const data = catalog([event({ occurrenceDates: ["2026-10-12", "2026-10-13"] })]);
  assert.deepEqual(searchPublicEvents(data, { from: "2026-09-01" }, NOW).events[0].dates, ["2026-10-13"]);
});

test("a wholly historical window is empty", () => {
  assert.equal(searchPublicEvents(catalog(), { through: "2026-10-12" }, NOW).events.length, 0);
});

test("rejects reversed and invalid windows", () => {
  assert.throws(() => searchPublicEvents(catalog(), { from: "2026-10-20", through: "2026-10-13" }, NOW), RangeError);
  assert.throws(() => searchPublicEvents(catalog(), { from: "2026-02-30" }, NOW), RangeError);
});

test("re-evaluates dates for long-lived server instances", () => {
  const data = catalog();
  assert.equal(getPublicEvent(data, "fixture-build-night", NOW).event.dates.length, 2);
  assert.deepEqual(getPublicEvent(data, "fixture-build-night", new Date("2026-10-14T16:00:00Z")).event.dates, ["2026-10-20"]);
  assert.equal(getPublicEvent(data, "fixture-build-night", new Date("2026-10-21T16:00:00Z")).event, null);
});

for (const status of ["cancelled", "canceled", "postponed", "closed", "inactive", "archived", "past", "stale"]) {
  test(`does not return ${status} entries`, () => {
    assert.equal(searchPublicEvents(catalog([event({ status })]), {}, NOW).events.length, 0);
  });
}

test("does not invent dates from cadence text", () => {
  assert.equal(searchPublicEvents(catalog([event({ dateOrCadence: "Every Tuesday", occurrenceDates: [] })]), {}, NOW).events.length, 0);
});

test("removes invalid and duplicate occurrences", () => {
  const dates = ["2026-10-20", "2026-10-13", "2026-10-13", "2026-02-30"];
  assert.deepEqual(searchPublicEvents(catalog([event({ occurrenceDates: dates })]), {}, NOW).events[0].dates, ["2026-10-13", "2026-10-20"]);
});

test("matches words across public name, host, venue, family and audience", () => {
  const result = searchPublicEvents(catalog(), { query: " BUILDERS   workshop MAKING " }, NOW);
  assert.equal(result.events.length, 1);
  assert.equal(searchPublicEvents(catalog(), { query: "unknown" }, NOW).events.length, 0);
});

test("never spreads private-looking fields or searches them", () => {
  const data = catalog([event({ ownerEmail: "private@example.org", internalNotes: "TOP_SECRET" })]);
  assert.equal(JSON.stringify(searchPublicEvents(data, {}, NOW)).includes("TOP_SECRET"), false);
  assert.equal(JSON.stringify(getPublicEvent(data, "fixture-build-night", NOW)).includes("private@example.org"), false);
  assert.equal(searchPublicEvents(data, { query: "TOP_SECRET" }, NOW).events.length, 0);
});

test("rejects malformed, credentialed, and non-HTTP source URLs", () => {
  for (const sourceUrl of ["not a url", "javascript:alert(1)", "file:///etc/passwd", "https://user:pass@example.org/a"]) {
    assert.equal(searchPublicEvents(catalog([event({ sourceUrl })]), {}, NOW).events.length, 0);
  }
  assert.equal(searchPublicEvents(catalog([event({ sourceUrl: "http://example.org/a" })]), {}, NOW).events.length, 1);
});

test("encodes the event ID in its detail link", () => {
  assert.equal(searchPublicEvents(catalog([event({ id: "fixture/a?b" })]), {}, NOW).events[0].detailsUrl, "https://buffaloprojects.com/events/fixture%2Fa%3Fb");
});

test("sorts by matching date, then name, then stable ID", () => {
  const data = catalog([
    event({ id: "z", name: "A", occurrenceDates: ["2026-10-20"] }),
    event({ id: "b", name: "A" }), event({ id: "a", name: "A" }),
    event({ id: "c", name: "B" }),
  ]);
  assert.deepEqual(searchPublicEvents(data, {}, NOW).events.map((item) => item.id), ["a", "b", "c", "z"]);
});

test("bounds result size and discloses truncation", () => {
  const data = catalog(Array.from({ length: 60 }, (_, index) => event({ id: `fixture-${index}` })));
  assert.equal(searchPublicEvents(data, {}, NOW).events.length, 20);
  const result = searchPublicEvents(data, { limit: 50 }, NOW);
  assert.equal(result.events.length, 50);
  assert.equal(result.pagination.totalMatching, 60);
  assert.equal(result.pagination.truncated, true);
});

test("rejects out-of-range or fractional limits", () => {
  for (const limit of [0, -1, 51, 1.5, Number.NaN]) {
    assert.throws(() => searchPublicEvents(catalog(), { limit }, NOW), RangeError);
  }
});

test("returns null for an unknown ID", () => {
  assert.equal(getPublicEvent(catalog(), "missing", NOW).event, null);
});

test("does not pretend an invalid snapshot was reviewed now", () => {
  assert.throws(() => searchPublicEvents({ ...catalog(), generatedAt: "invalid" }, {}, NOW), RangeError);
});

test("whitelists source-ledger fields and retains failures", () => {
  const sources = [{ sourceId: "fixture", organization: "Fixture", collector: "curated-event-records", status: "failed", attemptedAt: REVIEWED, lastSuccessfulAt: null, published: 0, reason: "Invalid source record", privateToken: "NOT_PUBLIC" }];
  const result = listPublicEventSources(catalog([], sources), NOW);
  assert.equal(result.sources[0].status, "failed");
  assert.equal(result.coverage.liveRevalidated, false);
  assert.equal(JSON.stringify(result).includes("NOT_PUBLIC"), false);
});

test("empty snapshots are valid and make no coverage claim", () => {
  const result = searchPublicEvents(catalog([]), {}, NOW);
  assert.deepEqual(result.events, []);
  assert.equal(result.pagination.totalMatching, 0);
  assert.equal(result.pagination.truncated, false);
  assert.equal(result.coverage.snapshotEventCount, 0);
});
