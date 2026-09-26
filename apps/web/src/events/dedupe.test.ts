import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import type {
  createStructuredResponse,
  StructuredResponseOptions,
} from "@/services/openaiClient";

import {
  dedupeEvents,
  eventAuthority,
  eventCandidatePairs,
  verifyDuplicate,
  type DuplicateVerdict,
} from "./dedupe";
import { EVENT_FEEDS } from "./feeds";
import type { EventSourceRecord } from "./schema";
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
// (above), and the county page an LLM read.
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

/** What the judge says about each pair of names, and what it quotes. */
const judgments: {
  names: [string, string];
  same: boolean;
  quotes: Record<string, string>;
}[] = [
  {
    names: [curatedClinic.name, wnylc.name],
    same: true,
    quotes: {
      [curatedClinic.name]: "Small Business Legal Clinic",
      [wnylc.name]: "Small Business Legal Clinic",
    },
  },
  {
    names: [curatedClinic.name, pageClinic.name],
    same: true,
    quotes: {
      [curatedClinic.name]: "West Side Bazaar",
      [pageClinic.name]: "West Side Bazaar",
    },
  },
  {
    names: [pageClinic.name, wnylc.name],
    same: true,
    quotes: { [pageClinic.name]: "at WEDI", [wnylc.name]: "WEDI" },
  },
  {
    names: [curatedIbm.name, ubIbm.name],
    same: true,
    quotes: {
      [curatedIbm.name]: "Ask Me Anything: IBM",
      [ubIbm.name]: "Ask Me Anything: IBM",
    },
  },
  // Wrong, and the quote gives it away: B never mentions IBM.
  {
    names: [curatedIbm.name, ubHospital.name],
    same: true,
    quotes: {
      [curatedIbm.name]: "Ask Me Anything: IBM",
      [ubHospital.name]: "Ask Me Anything: IBM",
    },
  },
];

function fakeJudge() {
  return vi.fn(async <T>(options: StructuredResponseOptions<T>) => {
    const verdicts: DuplicateVerdict[] = options.input
      .split("\n\n---\n\n")
      .map((chunk) => {
        const id = /^ITEM (\S+)/.exec(chunk)![1]!;
        const [nameA = "", nameB = ""] = [
          ...chunk.matchAll(/^name: (.*)$/gm),
        ].map((match) => match[1]!);
        const judgment = judgments.find(
          ({ names }) => names.includes(nameA) && names.includes(nameB),
        );
        return {
          id,
          same: judgment?.same ?? false,
          quoteA: judgment?.quotes[nameA] ?? null,
          quoteB: judgment?.quotes[nameB] ?? null,
        };
      });
    return {
      output: options.schema.parse({ verdicts }),
      usage: {
        inputTokens: 50,
        outputTokens: 10,
        totalTokens: 60,
        model: "gpt-5.6-luna" as const,
      },
    };
  }) satisfies typeof createStructuredResponse;
}

describe("duplicate candidates", () => {
  it("pairs same-day records from different sources whose names and venues overlap", () => {
    const pairs = eventCandidatePairs(records, TODAY);

    expect(pairs.map((pair) => [pair.left.id, pair.right.id])).toEqual(
      expect.arrayContaining([
        [curatedClinic.id, wnylc.id],
        [curatedClinic.id, pageClinic.id],
        [pageClinic.id, wnylc.id],
        [curatedIbm.id, ubIbm.id],
        [curatedIbm.id, ubHospital.id],
      ]),
    );
    expect(pairs).toHaveLength(5);
  });

  it("never proposes events whose start times disagree", () => {
    const later = { ...ubIbm, dateOrCadence: "2026-09-29 7:00 PM to 8:00 PM" };
    expect(eventCandidatePairs([curatedIbm, later], TODAY)).toEqual([]);
  });
});

describe("duplicate judge", () => {
  it("merges only verified same-event verdicts and keeps the higher-authority record", async () => {
    const { records: merged, report } = await dedupeEvents({
      records,
      feeds: EVENT_FEEDS,
      curatedIds: new Set([curatedClinic.id, curatedIbm.id]),
      today: TODAY,
      create: fakeJudge(),
    });

    expect(merged.map((event) => event.id)).toEqual([
      curatedClinic.id,
      curatedIbm.id,
      ubHospital.id,
    ]);
    // The host's own calendar owns the facts; the curated row lends its id
    // (public URLs stay put) and its reviewed host.
    expect(merged[0]).toMatchObject({
      name: "Small Business Legal Clinic",
      venue: "WEDI",
      feedId: "squarespace-wnylc",
      host: "Western New York Law Center and WEDI",
    });
    expect(merged[1]).toMatchObject({
      name: "OpXpo | Ask Me Anything: IBM",
      feedId: "ub-calendar",
    });
    expect(
      report.merges.map(({ winner, loser, publishedAs }) => [
        winner.id,
        loser.id,
        publishedAs,
      ]),
    ).toEqual([
      [ubIbm.id, curatedIbm.id, curatedIbm.id],
      [wnylc.id, curatedClinic.id, curatedClinic.id],
      // The page record joins the cluster through the curated row's pair and
      // loses to the feed record; the page/WNYLC pair then merges nothing new.
      [curatedClinic.id, pageClinic.id, curatedClinic.id],
    ]);
    expect(report.rejected).toEqual([
      `${curatedIbm.id} / ${ubHospital.id}: quoteB "Ask Me Anything: IBM" is not in ${ubHospital.id}'s name or venue`,
    ]);
  });

  it("leaves every pair unmerged and pending when no model is available", async () => {
    const { records: kept, report } = await dedupeEvents({
      records,
      feeds: EVENT_FEEDS,
      curatedIds: new Set(),
      today: TODAY,
      create: null,
    });

    expect(kept).toEqual(records);
    expect(report).toMatchObject({ candidatePairs: 5, pending: 5, merges: [] });
  });

  it("treats a 'different' verdict as final", () => {
    expect(
      verifyDuplicate(
        { id: "pair-1", same: false, quoteA: null, quoteB: null },
        curatedIbm,
        ubIbm,
      ),
    ).toEqual({ status: "different" });
  });

  it("ranks structured feeds over page extraction over curated rows", () => {
    const rank = eventAuthority(EVENT_FEEDS);
    expect(rank(wnylc)).toBeGreaterThan(rank(pageClinic));
    expect(rank(pageClinic)).toBeGreaterThan(rank(curatedClinic));
  });
});
