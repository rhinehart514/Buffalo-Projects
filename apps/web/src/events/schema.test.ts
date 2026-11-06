import { describe, expect, it } from "vitest";

import { EventSourceRecordSchema } from "./schema";

const record = {
  id: "maker-night-2026-11-10",
  name: "Maker night",
  eventFamily: "Maker nights",
  type: "meetup",
  status: "upcoming",
  dateOrCadence: "2026-11-10 6:00 PM to 8:00 PM",
  host: "Independent host",
  venue: "Buffalo, NY",
  audience: "makers",
  sourceUrl: "https://organizer.example/events/maker-night",
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
  startDate: "2026-11-10",
  isRecurring: false,
  feedId: null,
};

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
