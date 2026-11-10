import { describe, expect, it } from "vitest";

import { heldKinds, NO_PAPERS, papersInputSchema } from "./contracts";
import { papersStatements } from "./statements";
import { readPapers, savePapers } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const T0 = new Date("2026-11-10T15:00:00.000Z");
const T1 = new Date("2026-11-20T15:00:00.000Z");

describe("papers", () => {
  it("reads as none held until the person says so", async () => {
    const { db } = createFirestoreFixture();
    expect(await readPapers("u1", db)).toEqual(NO_PAPERS);
  });

  it("keeps the day a paper was first said, and moves it when its end date changes", async () => {
    const { db } = createFirestoreFixture();
    await savePapers(
      "u1",
      {
        held: [
          { kind: "taxForm" },
          { kind: "insurance", goodUntil: "2027-01-31" },
        ],
      },
      { db, now: T0 },
    );
    const again = await savePapers(
      "u1",
      {
        held: [
          { kind: "taxForm" },
          { kind: "insurance", goodUntil: "2028-01-31" },
        ],
      },
      { db, now: T1 },
    );
    expect(again.papers).toEqual([
      { kind: "taxForm", saidAt: T0.toISOString(), goodUntil: undefined },
      { kind: "insurance", saidAt: T1.toISOString(), goodUntil: "2028-01-31" },
    ]);
  });

  it("stops counting a paper the day after it runs out, and says so on the Record", async () => {
    const { db } = createFirestoreFixture();
    const papers = await savePapers(
      "u1",
      { held: [{ kind: "insurance", goodUntil: "2026-12-31" }] },
      { db, now: T0 },
    );
    expect(heldKinds(papers, "2026-12-31").has("insurance")).toBe(true);
    expect(heldKinds(papers, "2027-01-01").has("insurance")).toBe(false);
    expect(papersStatements(papers, "You", "2027-01-01")[0]).toMatchObject({
      says: "Insurance certificate ran out 2026-12-31.",
      holds: false,
      kind: "paper",
    });
    expect(papersStatements(papers, "You", "2026-11-10")[0]?.says).toBe(
      "Holds: Insurance certificate, good until 2026-12-31.",
    );
  });

  it("refuses the same paper twice", () => {
    expect(
      papersInputSchema.safeParse({
        held: [{ kind: "taxForm" }, { kind: "taxForm" }],
      }).success,
    ).toBe(false);
  });
});
