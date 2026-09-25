import { describe, expect, it } from "vitest";

import {
  eventClashes,
  payTransparency,
  type BenchmarkEvent,
} from "./benchmarks";
import { jobRecordId } from "./projections";

import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import type { PublishedJob } from "@/jobs/publishedSnapshot";

function job(
  id: string,
  employer: string,
  statesPay: boolean,
  read = true,
): PublishedJob {
  const opening = publishedJob(
    normalizeJobPosting({
      id,
      externalId: id,
      sourceId: "source-1",
      title: `Role ${id}`,
      employer,
      source: {
        sourceId: "source-1",
        organization: employer,
        sourceUrl: "https://example.com/jobs",
        sourceTier: "canonical-employer",
        sector: "professional_services",
      },
      location: "Buffalo, NY",
      applicationUrl: `https://example.com/jobs/${id}`,
      freshness: "current",
    }),
    "2026-09-20T12:00:00.000Z",
    "checked-at-source",
  );
  return {
    ...opening,
    facts: {
      ...opening.facts,
      descriptionHash: read ? `hash-${id}` : null,
      pay: statesPay
        ? {
            value: { min: 20, max: 30, period: "hour", currency: "USD" },
            quote: "$20–30 an hour",
            origin: "source-field",
          }
        : null,
    },
  };
}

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

function listed(jobs: PublishedJob[], events: BenchmarkEvent[]) {
  return {
    jobs: jobs.map((opening) => ({ recordId: jobRecordId(opening) })),
    events: events.map((occurrence) => ({ recordId: occurrence.id })),
  };
}

describe("pay transparency", () => {
  const others = ["A", "B", "C", "D", "E"].flatMap((employer) => [
    job(`${employer}-1`, employer, true),
    job(`${employer}-2`, employer, false),
    job(`${employer}-3`, employer, false),
    job(`${employer}-4`, employer, false),
  ]);

  it("compares an employer's share with every other employer's roles", () => {
    const own = [
      job("own-1", "Own", true),
      job("own-2", "Own", true),
      job("own-3", "Own", false),
    ];
    expect(payTransparency(listed(own, []), [...own, ...others])).toEqual({
      listed: 2,
      total: 3,
      othersShare: 0.25,
    });
  });

  it("counts only postings whose full text was read", () => {
    const own = [
      job("own-1", "Own", true),
      job("own-2", "Own", false),
      job("own-3", "Own", false),
      job("own-4", "Own", false, false),
    ];
    expect(payTransparency(listed(own, []), [...own, ...others])).toEqual({
      listed: 1,
      total: 3,
      othersShare: 0.25,
    });
    const unread = own.map((opening, index) =>
      job(`unread-${index}`, "Own", false, false),
    );
    expect(
      payTransparency(listed(unread, []), [...unread, ...others]),
    ).toBeNull();
  });

  it("says nothing for fewer than three roles or five other employers", () => {
    const own = [job("own-1", "Own", true), job("own-2", "Own", false)];
    expect(payTransparency(listed(own, []), [...own, ...others])).toBeNull();
    const three = [...own, job("own-3", "Own", true)];
    expect(
      payTransparency(listed(three, []), [...three, ...others.slice(0, 16)]),
    ).toBeNull();
  });
});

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
    expect(eventClashes(listed([], own), [...own, ...others], today)).toEqual({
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
      eventClashes(listed([], own), [...own, ...others, online], today),
    ).toEqual({ shared: 0, total: 2, othersShare: 0 });
  });

  it("says nothing for a single night", () => {
    const own = [event("own-1", "own", ["2026-10-10"])];
    expect(
      eventClashes(listed([], own), [...own, ...others], today),
    ).toBeNull();
  });
});
