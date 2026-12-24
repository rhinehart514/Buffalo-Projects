import { describe, expect, it, vi } from "vitest";

import {
  aggregateDemand,
  classifySignatures,
  describeDemandSignature,
} from "./aggregate";
import { DemandReportSchema } from "./contracts";
import { countRecords, publicVocabulary } from "./searchObservation";
import {
  demandSignature,
  demandSignal,
  mayRecordDemand,
  demandSignatureKey,
} from "./signal";
import { SearchDemandSignalSchema, type SearchDemandSignal } from "./contracts";
import { DEMAND_INTENTS } from "./taxonomy";

import { buildLocalSearchIntent, intentFilters } from "@/search/publicSearch";
import type { PublicSearchResult } from "@/search/searchContract";
import type { PublicMapItem } from "@/search/types";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";

const items: PublicMapItem[] = [
  {
    id: "event:printer",
    kind: "event",
    title: "3D Printer Certification Class",
    organization: "Hosted by Buffalo Maker Space",
    summary: "Workshop for makers, led by Jane Doe.",
    locationLabel: "Buffalo",
    facts: ["Saturday 10 AM", "Main Street"],
    sourceName: "Buffalo Maker Space",
    sourceUrl: "https://example.com/printer",
    detailPath: "/events/printer",
    image: null,
    markerImage: null,
    date: "2026-10-04",
    freshnessLabel: "Host-published event",
    geometry: null,
  },
];

function signal(
  query: string,
  overrides: Partial<SearchDemandSignal> = {},
): SearchDemandSignal {
  return {
    ...demandSignal({
      filters: intentFilters(buildLocalSearchIntent(query)),
      mode: "local",
      layers: ["job", "event", "place"],
      resultCount: overrides.resultCount ?? 0,
      vocabulary: publicVocabulary(items),
      connection: "ip:203.0.113.9|Firefox",
      day: "2026-09-25",
      surface: "ask",
      query,
    }),
    ...overrides,
  };
}

describe("demandSignal", () => {
  it("keeps only words the site publishes, never the raw query, when a search finds something", () => {
    const result = signal("printer class with jane doe at 12 elm street", {
      resultCount: 3,
    });
    // "street" is on a published listing; "elm", "jane", and "doe" are not.
    expect(result.terms).toEqual(["printer", "class", "street"]);
    expect(result.zeroResultText).toBeUndefined();
    expect(JSON.stringify(result)).not.toMatch(/jane|doe|elm|203\.0|firefox/iu);
    expect(SearchDemandSignalSchema.parse(result)).toEqual(result);
  });

  it("keeps a redacted copy of the words only when a search finds nothing", () => {
    const result = signal(
      "Welding apprenticeship near 14201, call Jane Doe 716-555-0100 or jane@example.com https://x.example/jobs @janedoe",
    );
    expect(result.resultCount).toBe(0);
    expect(result.zeroResultText).toBe("welding apprenticeship near call or");
    expect(result.zeroResultText).not.toMatch(/jane|doe|716|14201|example|@/iu);
    expect(SearchDemandSignalSchema.parse(result)).toEqual(result);
  });

  it("drops places the site never names and rounds pay", () => {
    const result = signal("maker events near grandma's house paying $87,500");
    expect(result.locations).toEqual([]);
    expect(result.payFloor).toBe(80_000);
    expect(signal("maker events near buffalo").locations).toEqual(["buffalo"]);
  });

  it("buckets visitors per day and signature without linking searches", () => {
    const bucket = (query: string, day: string, connection: string) =>
      demandSignal({
        filters: intentFilters(buildLocalSearchIntent(query)),
        mode: "local",
        layers: ["event"],
        resultCount: 0,
        vocabulary: publicVocabulary(items),
        connection,
        day,
        surface: "filter",
        query,
      }).visitorBucket;
    const first = bucket("maker events", "2026-09-25", "ip:a");
    expect(first).toMatch(/^[0-9a-f]{4}$/u);
    expect(bucket("maker events", "2026-09-25", "ip:a")).toBe(first);
    expect(bucket("maker events", "2026-09-26", "ip:a")).not.toBe(first);
    expect(bucket("printer class", "2026-09-25", "ip:a")).not.toBe(first);
    expect(demandSignature(signal("maker events"))).not.toHaveProperty(
      "visitorBucket",
    );
  });

  it("counts matching openings, not employers", () => {
    const results = [
      {
        kind: "event",
        id: "event:printer",
        title: "Printer certification",
        organization: "Buffalo Maker Space",
        location: "Buffalo",
        date: null,
        detailPath: null,
        score: 1,
        relevance: null,
        checks: [],
      },
      {
        kind: "organization",
        id: "organization:roswell",
        title: "Roswell Park",
        path: null,
        location: "Buffalo",
        score: 1,
        relevance: null,
        totalOpenings: 4,
        matchingOpenings: 2,
        postings: [],
      },
    ] satisfies PublicSearchResult[];
    expect(countRecords(results)).toBe(3);
  });

  it("honors GPC, Do Not Track, and a forwarded analytics refusal", () => {
    expect(mayRecordDemand(new Headers())).toBe(true);
    expect(mayRecordDemand(new Headers({ "Sec-GPC": "1" }))).toBe(false);
    expect(mayRecordDemand(new Headers({ DNT: "1" }))).toBe(false);
    expect(
      mayRecordDemand(new Headers({ "x-analytics-consent": "denied" })),
    ).toBe(false);
  });
});

describe("classifySignatures", () => {
  const signature = demandSignature(signal("maker events"));
  const signatures = new Map([[demandSignatureKey(signature), signature]]);

  it("asks Jev one choice over the fixed taxonomy per signature", async () => {
    const run = fakeJevAnswers(() => ({ intent: "events_making" }));
    const { intents, classified } = await classifySignatures(signatures, {
      run,
    });
    expect([...intents.values()]).toEqual(["events_making"]);
    expect(classified).toBe(true);
    const question = run.mock.calls[0]?.[0].questions["intent"];
    expect(question?.type).toBe("choice");
    expect(
      Object.keys(question?.type === "choice" ? question.criteria : {}),
    ).toEqual(DEMAND_INTENTS);
  });

  it("says unclear without Jev or when it fails", async () => {
    expect([
      ...(await classifySignatures(signatures, { run: null })).intents.values(),
    ]).toEqual(["unclear"]);
    const failing = vi.fn(() => Promise.reject(new Error("down")));
    const result = await classifySignatures(signatures, { run: failing });
    expect([...result.intents.values()]).toEqual(["unclear"]);
    expect(result.classified).toBe(false);
  });
});

describe("aggregateDemand", () => {
  it("counts intents and names signatures several visitors could not get answered", async () => {
    const run = fakeJevAnswers((request) => ({
      intent: JSON.stringify(request.state).includes("maker")
        ? "events_making"
        : "jobs_healthcare",
    }));
    const signals = [
      signal("maker events", { visitorBucket: "aaaa", resultCount: 1 }),
      signal("maker events", { visitorBucket: "bbbb", resultCount: 0 }),
      signal("maker events", { visitorBucket: "bbbb", resultCount: 0 }),
      signal("healthcare jobs", { visitorBucket: "cccc", resultCount: 12 }),
      signal("healthcare jobs", { visitorBucket: "dddd", resultCount: 9 }),
    ];
    const report = await aggregateDemand({
      signals,
      since: "2026-08-29",
      until: "2026-09-25",
      generatedAt: "2026-09-25T18:00:00.000Z",
      classify: { run },
    });
    expect(DemandReportSchema.parse(report)).toEqual(report);
    expect(report).toMatchObject({ searches: 5, shapes: 2, classifier: "jev" });
    expect(report.intents[0]).toEqual({
      intent: "events_making",
      label: "Maker and fabrication events",
      searches: 3,
      visitors: 2,
      zeroResult: 2,
      lowResult: 3,
      medianResults: 0,
    });
    expect(report.gaps).toEqual([
      expect.objectContaining({
        intent: "events_making",
        summary: describeDemandSignature(demandSignature(signals[0]!)),
        searches: 3,
        visitors: 2,
        maxResults: 1,
      }),
    ]);
    // Only the misses keep their (redacted) words, counted by visitor.
    expect(report.zeroResultQueries).toEqual([
      { text: "maker events", searches: 2, visitors: 1 },
    ]);
    expect(report.surfaces).toEqual({ ask: 5, filter: 0 });
    expect(JSON.stringify(report.gaps)).not.toContain("zeroResultText");
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("does not report a signature only one visitor searched", async () => {
    const report = await aggregateDemand({
      signals: [signal("printer class", { visitorBucket: "aaaa" })],
      since: "2026-08-29",
      until: "2026-09-25",
      generatedAt: "2026-09-25T18:00:00.000Z",
      classify: { run: null },
    });
    expect(report.gaps).toEqual([]);
    expect(report.classifier).toBe("none");
  });
});
