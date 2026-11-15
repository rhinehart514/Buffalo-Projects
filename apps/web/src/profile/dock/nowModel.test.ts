import { describe, expect, it } from "vitest";

import { nowLine, type NowInput } from "./nowModel";

const NOW = Date.parse("2026-11-15T18:00:00Z");

function model(parts: {
  opens?: { name: string; at: string }[];
  going?: { id: string; name: string; closes: string }[];
}): NowInput {
  return {
    nowMs: NOW,
    rows: [
      {
        id: "p",
        name: "Buffalo Projects",
        openers: (parts.opens ?? []).map((open) => ({
          person: { name: open.name, initials: "X", photo: null },
          opens: 1,
          at: open.at,
          times: [open.at],
          last: "",
          fresh: false,
          exchangeId: open.name,
          live: true,
        })),
      },
    ],
    calls: (parts.going ?? []).map((event) => ({
      ...event,
      kind: "event" as const,
      going: true,
    })),
  };
}

describe("the line at the foot of the dock", () => {
  it("says a fresh open first", () => {
    const line = nowLine(
      model({
        opens: [{ name: "Tasha Okafor", at: "2026-11-15T16:00:00Z" }],
        going: [{ id: "e", name: "Coffee", closes: "2026-11-16" }],
      }),
    );
    expect(line).toMatchObject({
      lead: "Tasha Okafor",
      what: "opened Buffalo Projects",
      ago: "2 h ago",
    });
  });

  it("says the next event you're going to when nothing is fresh", () => {
    const line = nowLine(
      model({
        opens: [{ name: "Tasha Okafor", at: "2026-11-12T16:00:00Z" }],
        going: [{ id: "e", name: "Coffee", closes: "2026-11-16" }],
      }),
    );
    expect(line).toMatchObject({ lead: "Tomorrow", what: "Coffee" });
  });

  it("stays quiet with nothing recent and nothing ahead", () => {
    expect(
      nowLine(model({ opens: [{ name: "Old", at: "2026-10-01T12:00:00Z" }] })),
    ).toBeNull();
  });
});
