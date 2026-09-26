import { describe, expect, it } from "vitest";
import { z } from "zod";

import { emptyJevStats } from "@/services/jev";
import { fakeJev, scoreAnswer } from "@/test/fakeJev";

import { builderFitRequest, scoreBuilderFit } from "./builderFit";
import type { EventSourceRecord } from "./schema";

function record(
  id: string,
  name: string,
  extra: Partial<EventSourceRecord> = {},
): EventSourceRecord {
  return {
    id,
    name,
    eventFamily: "Family",
    type: "meetup",
    status: "upcoming",
    dateOrCadence: "2026-10-01 6:00 PM to 8:00 PM",
    host: "Host",
    venue: "Venue",
    audience: "builders",
    sourceUrl: `https://example.org/${id}`,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: "2026-10-01",
    isRecurring: false,
    feedId: null,
    ...extra,
  };
}

const FIT = new Map<string, number>([
  ["Founder pitch night", 2.9],
  ["Yoga", 0],
]);

function fitJev() {
  return fakeJev((request) => {
    const { name } = z.object({ name: z.string() }).parse(request.state);
    return { builderFit: scoreAnswer(FIT.get(name) ?? 1) };
  });
}

describe("builder fit", () => {
  const pitch = record("pitch", "Founder pitch night");
  const yoga = record("yoga", "Yoga");
  const classified = record("hack", "Hackathon", { builderFit: 2.7 });

  it("scores unscored records and keeps a classified event's own score", async () => {
    const jev = fitJev();
    const stats = emptyJevStats();
    const { records, unscored } = await scoreBuilderFit({
      records: [pitch, yoga, classified],
      previous: [],
      run: jev.run,
      stats,
    });

    expect(records.map((item) => item.builderFit)).toEqual([2.9, 0, 2.7]);
    expect(unscored).toBe(0);
    expect(jev.calls).toHaveBeenCalledTimes(2);
  });

  it("keeps last run's score without Jev, and leaves new records unscored", async () => {
    const { records, unscored } = await scoreBuilderFit({
      records: [pitch, yoga],
      previous: [{ ...pitch, builderFit: 2.5 }],
      run: null,
    });

    expect(records.map((item) => item.builderFit)).toEqual([2.5, undefined]);
    expect(unscored).toBe(1);
  });

  it("asks about typed fields only, never dates", () => {
    expect(Object.keys(builderFitRequest(pitch).state)).toEqual([
      "name",
      "type",
      "series",
      "host",
      "venue",
      "audience",
    ]);
  });
});
