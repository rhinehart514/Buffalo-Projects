import { describe, expect, it } from "vitest";

import { EventSourceRecordSchema } from "./schema";

import { EVENT_SOURCE_RECORDS } from "@/data/buffalo-events";

const record = EVENT_SOURCE_RECORDS[0]!;

describe("event record contract", () => {
  it("rejects keys the contract does not name", () => {
    const result = EventSourceRecordSchema.safeParse({
      ...record,
      relevantScore: 0.9,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.code).toBe("unrecognized_keys");
  });

  it("rejects unknown keys inside relevance too", () => {
    expect(
      EventSourceRecordSchema.safeParse({
        ...record,
        relevance: {
          category: "technology",
          probability: 0.9,
          quote: null,
          reason: "the model said so",
        },
      }).success,
    ).toBe(false);
  });

  it("accepts a Jev-classified record with no quote", () => {
    expect(
      EventSourceRecordSchema.safeParse({
        ...record,
        builderFit: 2.4,
        relevance: { category: "technology", probability: 0.9, quote: null },
      }).success,
    ).toBe(true);
  });
});
