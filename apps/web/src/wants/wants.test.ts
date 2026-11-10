import { describe, expect, it } from "vitest";

import { NO_WANTS, wantsInputSchema } from "./contracts";
import { wantsStatements } from "./statements";
import { readWants, saveWants } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-11-10T15:00:00.000Z");

describe("wants", () => {
  it("reads as nothing said until the person says something", async () => {
    const { db } = createFirestoreFixture();
    expect(await readWants("u1", db)).toEqual(NO_WANTS);
    expect(wantsStatements(NO_WANTS, "Jacob")).toEqual([]);
  });

  it("dates what was said to when it was saved", async () => {
    const { db } = createFirestoreFixture();
    await saveWants(
      "u1",
      { wants: ["clients", "job"], terms: { rate: "$90/hour" } },
      { db, now: NOW },
    );
    const wants = await readWants("u1", db);
    expect(wants.saidAt).toBe(NOW.toISOString());
    expect(
      wantsStatements(wants, "Jacob").map(({ kind, says, standsBehind }) => ({
        kind,
        says,
        standsBehind,
      })),
    ).toEqual([
      { kind: "want", says: "Taking on clients.", standsBehind: "You" },
      { kind: "want", says: "Looking for a job.", standsBehind: "You" },
      { kind: "term", says: "Rate: $90/hour.", standsBehind: "You" },
    ]);
  });

  it("refuses the same want twice", () => {
    expect(
      wantsInputSchema.safeParse({ wants: ["job", "job"], terms: {} }).success,
    ).toBe(false);
  });
});
