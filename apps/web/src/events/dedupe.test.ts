import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { z } from "zod";

import { fakeJev, noulAnswer } from "@/test/fakeJev";

import {
  DUPLICATE_GATE,
  dedupeEvents,
  eventAuthority,
  eventCandidatePairs,
  sameEventRequest,
} from "./dedupe";
import { EVENT_FEEDS } from "./feeds";
import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";
import { parseSquarespaceEvents } from "./squarespace";

const TODAY = "2026-09-25";
const wnylc = parseSquarespaceEvents(
  readFileSync(
    resolve(process.cwd(), "src/events/__fixtures__/wnylc-events.html"),
    "utf8",
  ),
  EVENT_FEEDS.find((feed) => feed.id === "squarespace-wnylc")!,
  new Date(`${TODAY}T12:00:00Z`),
).records.find((record) => record.name === "Small Business Legal Clinic")!;

function record(
  overrides: Partial<EventSourceRecord> &
    Pick<EventSourceRecord, "id" | "name" | "venue" | "dateOrCadence">,
): EventSourceRecord {
  return {
    eventFamily: "Family",
    type: "event",
    status: "upcoming",
    host: "Host",
    audience: "builders",
    sourceUrl: `https://example.org/${overrides.id}`,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: overrides.dateOrCadence.slice(0, 10),
    isRecurring: false,
    feedId: null,
    ...overrides,
  };
}

// The same clinic, three ways: a hand-kept row, the host's own calendar
// (above), and the county page Jev read.
const curatedClinic = record({
  id: "wnylc-small-business-legal-clinic-2026-10-06",
  name: "Small Business Legal Clinic at West Side Bazaar",
  venue: "West Side Bazaar, 1432 Niagara Street Buffalo",
  dateOrCadence: "2026-10-06 12:00 PM to 2:00 PM",
  host: "Western New York Law Center and WEDI",
  eventFamily: "WNYLC small business clinics",
});
const pageClinic = record({
  id: "business-law-advice-at-wedi-2026-10-06",
  name: "Business Law Advice at WEDI",
  venue: "West Side Bazaar",
  dateOrCadence: "2026-10-06 12:00 PM to 2:00 PM",
  feedId: "page-erie-county-business-events",
});
const curatedIbm = record({
  id: "ub-ask-me-anything-ibm",
  name: "Ask Me Anything: IBM",
  venue: "Knox Hall Room 104, UB North Campus",
  dateOrCadence: "2026-09-29 4:30 PM to 6:00 PM",
});
const ubIbm = record({
  id: "opxpo-ask-me-anything-ibm-2026-09-29",
  name: "OpXpo | Ask Me Anything: IBM",
  venue: "Knox Hall - Room 104",
  dateOrCadence: "2026-09-29 4:30 PM to 6:00 PM",
  feedId: "ub-calendar",
});
const ubHospital = record({
  id: "opxpo-ask-me-anything-hospital-systems-2026-09-29",
  name: "OpXpo | Ask Me Anything: Hospital Systems",
  venue: "Harriman Hall - Room 105",
  dateOrCadence: "2026-09-29 4:30 PM to 6:00 PM",
  feedId: "ub-calendar",
});
const records = [
  curatedClinic,
  curatedIbm,
  pageClinic,
  wnylc,
  ubIbm,
  ubHospital,
];

/** Jev's same-event probability for each pair of names. */
const SAME: { names: [string, string]; probability: number }[] = [
  // Never asked: same date, start time, and street, so code merges them.
  { names: [curatedClinic.name, wnylc.name], probability: 0.97 },
  // In the band: listed for a person, not merged.
  { names: [curatedClinic.name, pageClinic.name], probability: 0.7 },
  { names: [curatedIbm.name, ubIbm.name], probability: 0.94 },
  { names: [curatedIbm.name, ubHospital.name], probability: 0.03 },
];

const IdentitySchema = z.object({
  a: z.object({ name: z.string() }),
  b: z.object({ name: z.string() }),
});

function sameEventJev() {
  return fakeJev((request) => {
    const { a, b } = IdentitySchema.parse(request.state);
    const match = SAME.find(
      ({ names }) => names.includes(a.name) && names.includes(b.name),
    );
    return { same: noulAnswer(match?.probability ?? 0) };
  });
}

describe("duplicate candidates", () => {
  it("pairs same-day records from different sources whose names and venues overlap", () => {
    const pairs = eventCandidatePairs(records, TODAY);

    expect(pairs.map((pair) => [pair.left.id, pair.right.id])).toEqual(
      expect.arrayContaining([
        [curatedClinic.id, wnylc.id],
        [curatedClinic.id, pageClinic.id],
        [curatedIbm.id, ubIbm.id],
        [curatedIbm.id, ubHospital.id],
      ]),
    );
    expect(pairs).toHaveLength(4);
  });

  it("never proposes events whose start times disagree", () => {
    const later = { ...ubIbm, dateOrCadence: "2026-09-29 7:00 PM to 8:00 PM" };
    expect(eventCandidatePairs([curatedIbm, later], TODAY)).toEqual([]);
  });
});

describe("duplicate judge", () => {
  it("merges only at accept, keeps the higher-authority record, and lists unsure pairs", async () => {
    const { records: merged, report } = await dedupeEvents({
      records,
      feeds: EVENT_FEEDS,
      curatedIds: new Set([curatedClinic.id, curatedIbm.id]),
      today: TODAY,
      run: sameEventJev().run,
    });

    expect(merged.map((event) => event.id)).toEqual([
      curatedClinic.id,
      curatedIbm.id,
      pageClinic.id,
      ubHospital.id,
    ]);
    // The host's own calendar owns the facts; the curated row lends its id
    // (public URLs stay put) and its reviewed host.
    expect(merged[0]).toMatchObject({
      name: "Small Business Legal Clinic",
      venue: "WEDI, 1432 Niagara Street, Buffalo, NY 14213",
      feedId: "squarespace-wnylc",
      host: "Western New York Law Center and WEDI",
    });
    expect(merged[1]).toMatchObject({
      name: "OpXpo | Ask Me Anything: IBM",
      feedId: "ub-calendar",
    });
    expect(
      report.merges.map(({ winner, loser, publishedAs, basis }) => [
        winner.id,
        loser.id,
        publishedAs,
        basis,
      ]),
    ).toEqual([
      [wnylc.id, curatedClinic.id, curatedClinic.id, "same-time-and-place"],
      [ubIbm.id, curatedIbm.id, curatedIbm.id, "jev"],
    ]);
    expect(report.unsure).toEqual([
      {
        left: curatedClinic.id,
        right: pageClinic.id,
        score: expect.any(Number),
        probability: 0.7,
      },
    ]);
    expect(report.judgedDifferent).toBe(1);
  });

  it("leaves judged pairs pending when Jev is unavailable, but still merges same time and place", async () => {
    const { records: kept, report } = await dedupeEvents({
      records,
      feeds: EVENT_FEEDS,
      curatedIds: new Set(),
      today: TODAY,
      run: null,
    });

    expect(kept.map((event) => event.id)).toEqual(
      records.filter((event) => event !== wnylc).map((event) => event.id),
    );
    expect(report).toMatchObject({ candidatePairs: 3, pending: 3 });
    expect(report.merges).toEqual([
      expect.objectContaining({
        winner: { id: wnylc.id, feedId: "squarespace-wnylc" },
        loser: { id: curatedClinic.id, feedId: null },
        basis: "same-time-and-place",
      }),
    ]);
  });

  it("compares typed identity fields, never ids or sources", () => {
    expect(sameEventRequest(curatedIbm, ubIbm).state).toEqual({
      a: {
        name: "Ask Me Anything: IBM",
        when: "2026-09-29 4:30 PM to 6:00 PM",
        venue: "Knox Hall Room 104, UB North Campus",
        host: "Host",
      },
      b: {
        name: "OpXpo | Ask Me Anything: IBM",
        when: "2026-09-29 4:30 PM to 6:00 PM",
        venue: "Knox Hall - Room 104",
        host: "Host",
      },
    });
  });

  it("ranks structured feeds over page extraction over curated rows", () => {
    const rank = eventAuthority(EVENT_FEEDS);
    expect(rank(wnylc)).toBeGreaterThan(rank(pageClinic));
    expect(rank(pageClinic)).toBeGreaterThan(rank(curatedClinic));
    const reordered = eventAuthority([...EVENT_FEEDS].reverse());
    expect(reordered(wnylc)).toBe(rank(wnylc));
    expect(reordered(pageClinic)).toBe(rank(pageClinic));
  });
});

const LivePairsSchema = z.object({
  pairs: z.array(
    z.object({
      expectedSame: z.boolean(),
      jevSame: z.number(),
      left: EventSourceRecordSchema,
      right: EventSourceRecordSchema,
    }),
  ),
});

const live = LivePairsSchema.parse(
  JSON.parse(
    readFileSync(
      resolve(process.cwd(), "src/events/__fixtures__/duplicate-pairs.json"),
      "utf8",
    ),
  ),
).pairs;

describe("DUPLICATE_GATE on the 23 live candidate pairs", () => {
  it("merges no false pair and sends the rest of the doubt to a person", async () => {
    const recorded = new Map(
      live.map((pair) => [
        JSON.stringify(sameEventRequest(pair.left, pair.right).state),
        pair.jevSame,
      ]),
    );
    const unique = new Map(
      live
        .flatMap((pair) => [pair.left, pair.right])
        .map((record) => [record.id, record]),
    );
    const jev = fakeJev((request) => {
      const probability = recorded.get(JSON.stringify(request.state));
      if (probability === undefined) {
        throw new Error("the generator proposed a pair outside the fixture");
      }
      return { same: noulAnswer(probability) };
    });
    const { report } = await dedupeEvents({
      records: [...unique.values()],
      feeds: EVENT_FEEDS,
      curatedIds: new Set(),
      today: TODAY,
      run: jev.run,
    });

    expect(live).toHaveLength(23);
    expect(live.filter((pair) => pair.expectedSame)).toHaveLength(22);
    expect(report.candidatePairs).toBe(23);
    expect(report.judgedDifferent).toBe(1);
    expect(report.merges).toHaveLength(18);
    expect(report.unsure).toHaveLength(4);
    const falsePair = live.find((pair) => !pair.expectedSame)!;
    expect(falsePair.jevSame).toBeLessThanOrEqual(DUPLICATE_GATE.reject);
    for (const merge of report.merges) {
      expect([merge.winner.id, merge.loser.id]).not.toEqual(
        expect.arrayContaining([falsePair.left.id, falsePair.right.id]),
      );
    }
  });
});
