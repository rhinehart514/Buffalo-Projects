import { describe, expect, it } from "vitest";

import { demandLedger, recipients, type BuildSeasonRecord } from "./ledger";

const now = new Date("2026-11-10T12:00:00Z");
const record = (overrides: Partial<BuildSeasonRecord>): BuildSeasonRecord => ({
  email: "a@example.com",
  role: "builder",
  piece: null,
  notifyWhen: null,
  createdAt: "2026-11-09T12:00:00Z",
  ...overrides,
});

describe("demandLedger", () => {
  it("ranks pieces by asks and splits testing, live and organizations", () => {
    const rows = demandLedger(
      [
        record({ piece: "events", notifyWhen: "testing" }),
        record({ piece: "events", notifyWhen: "live", role: "organization" }),
        record({
          piece: "projects",
          notifyWhen: "testing",
          createdAt: "2026-10-01T00:00:00Z",
        }),
        record({}),
      ],
      now,
    );
    expect(rows[0]).toEqual({
      piece: "events",
      testing: 1,
      live: 1,
      organizations: 1,
      lastWeek: 2,
    });
    expect(rows.find((row) => row.piece === "projects")?.lastWeek).toBe(0);
    expect(rows.find((row) => row.piece === "list")?.live).toBe(1);
  });
});

describe("recipients", () => {
  it("tells testers at testing, and everyone who asked at live", () => {
    const records = [
      record({
        email: "t@example.com",
        piece: "events",
        notifyWhen: "testing",
      }),
      record({ email: "l@example.com", piece: "events", notifyWhen: "live" }),
      record({ email: "x@example.com", piece: "home", notifyWhen: "testing" }),
    ];
    expect(recipients(records, "events", "testing")).toEqual(["t@example.com"]);
    expect(recipients(records, "events", "live")).toEqual([
      "l@example.com",
      "t@example.com",
    ]);
  });
});
