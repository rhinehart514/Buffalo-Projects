import { describe, expect, it } from "vitest";

import { byStanding, standing, type Statement } from "./statements";

const NOW = Date.parse("2026-11-10T15:00:00Z");
const DAY = 86_400_000;

function statement(overrides: Partial<Statement> = {}): Statement {
  return {
    id: "a",
    about: "RodentRadar",
    says: "rodentradar.com answered.",
    source: "site",
    standsBehind: "Buffalo Projects opened the site",
    saidAt: NOW,
    checkedAt: NOW,
    holds: true,
    ...overrides,
  };
}

describe("standing", () => {
  it("is full weight when just checked and fades with the check, not the claim", () => {
    expect(standing(statement(), NOW)).toMatchObject({
      weight: 1,
      faded: false,
    });
    const old = statement({ saidAt: NOW - 200 * DAY, checkedAt: NOW - DAY });
    expect(standing(old, NOW).faded).toBe(false);
    expect(standing(old, NOW).checked.ago).toBe("yesterday");
    expect(standing(statement({ checkedAt: NOW - 15 * DAY }), NOW).weight).toBe(
      0.75,
    );
  });

  it("still shows a faded statement, at its floor weight, with its age", () => {
    const faded = standing(statement({ checkedAt: NOW - 45 * DAY }), NOW);
    expect(faded).toMatchObject({ faded: true, weight: 0.4 });
    expect(faded.checked.ago).toBe("6 weeks ago");
  });
});

describe("byStanding", () => {
  it("reads what holds first, freshest check first, faded last", () => {
    const ordered = byStanding(
      [
        statement({ id: "faded", checkedAt: NOW - 40 * DAY }),
        statement({ id: "broken", holds: false }),
        statement({ id: "older", checkedAt: NOW - 2 * DAY }),
        statement({ id: "fresh" }),
      ],
      NOW,
    );
    expect(ordered.map((item) => item.id)).toEqual([
      "fresh",
      "older",
      "broken",
      "faded",
    ]);
  });
});
