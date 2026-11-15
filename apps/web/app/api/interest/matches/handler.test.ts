// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createInterestMatchHandlers } from "./handler";

import { expressInterest } from "@/interest/store";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const asked = new Date("2026-11-01T12:00:00.000Z");
const now = new Date("2026-11-15T12:00:00.000Z");

describe("GET /api/interest/matches", () => {
  it("answers a person's own notify interest from the index, with no email", async () => {
    const { db } = createFirestoreFixture();
    await expressInterest(
      "ana",
      {
        target: { kind: "job", id: "moog-1", organizationId: "org-moog" },
        level: "notify",
        shared: false,
        note: "",
        label: "Machinist at Moog",
        href: "/jobs/moog-1",
      },
      { db, now: asked },
    );
    const { read } = createInterestMatchHandlers({
      run: (_request, operation) => operation("ana"),
      db,
      now: () => now,
      ledger: {
        updatedAt: now.toISOString(),
        jobs: {
          "moog-2": {
            firstSeenAt: "2026-11-10T00:00:00.000Z",
            removedAt: null,
          },
        },
        events: {},
        liveness: {},
      },
      published: () => ({
        jobs: [
          {
            id: "moog-2",
            title: "Machinist",
            employer: "Moog",
            organizationId: "org-moog",
            location: "East Aurora, NY",
            pay: null,
            detailPath: "/jobs/moog-2",
          },
        ],
        events: [],
      }),
    });
    const body = await (
      await read(new Request("https://bp.test/api/interest/matches"))
    ).json();
    expect(body.matches).toMatchObject([
      { kind: "job", id: "moog-2", path: "/jobs/moog-2" },
    ]);
  });

  it("reads the live index and the clock when nothing overrides them", async () => {
    const { db } = createFirestoreFixture();
    const { read } = createInterestMatchHandlers({
      run: (_request, operation) => operation("ana"),
      db,
      ledger: {
        updatedAt: now.toISOString(),
        jobs: {},
        events: {},
        liveness: {},
      },
    });
    const response = await read(
      new Request("https://bp.test/api/interest/matches"),
    );
    expect(await response.json()).toEqual({ matches: [] });
  });
});
