import { describe, expect, it } from "vitest";

import { laneName, lanesOf, type LaneHandoff } from "./lanes";

const NOW = new Date("2026-12-16T15:00:00Z");
const ago = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();

function handoff(over: Partial<LaneHandoff> = {}): LaneHandoff {
  return {
    id: "h1",
    projectId: "p1",
    projectName: "Rink",
    ask: "Draft the launch post",
    state: "working",
    from: { kind: "person", id: "me" },
    to: { kind: "person", id: "sam" },
    updatedAt: ago(1),
    ...over,
  };
}

describe("lanesOf", () => {
  it("puts each move in the lane of whoever holds it", () => {
    const lanes = lanesOf(
      [
        handoff(),
        handoff({ id: "h2", updatedAt: ago(4), projectName: "Kiln" }),
        handoff({
          id: "h3",
          from: { kind: "person", id: "sam" },
          to: { kind: "person", id: "me" },
        }),
      ],
      "me",
      NOW,
    );
    expect(lanes.map((lane) => lane.key)).toEqual(["p:me", "p:sam"]);
    const sam = lanes[1]!;
    expect(sam.holding.map((item) => item.id)).toEqual(["h2", "h1"]);
    expect(sam.fromYou).toBe(2);
    expect(sam.forThem).toBe(1);
    expect(sam.late).toBe(true);
    expect(sam.projects).toEqual(["Kiln", "Rink"]);
  });

  it("puts a question back with the one who asked", () => {
    const [lane] = lanesOf([handoff({ state: "input-required" })], "me", NOW);
    expect(lane?.who).toEqual({ kind: "you" });
  });

  it("gives agents their own lane, named for whose agent they are", () => {
    const [lane] = lanesOf(
      [
        handoff({
          to: { kind: "agent", keyId: "k1", holderId: "sam", label: "Claude" },
        }),
      ],
      "me",
      NOW,
    );
    expect(lane?.key).toBe("a:k1");
    expect(
      laneName(
        lane!.who,
        { sam: { name: "Sam", initials: "S", photo: null } },
        "me",
      ),
    ).toBe("Claude · Sam’s agent");
  });

  it("keeps only a team's people when asked", () => {
    const lanes = lanesOf(
      [handoff(), handoff({ id: "h2", to: { kind: "person", id: "ana" } })],
      "me",
      NOW,
      new Set(["me", "ana"]),
    );
    expect(lanes.map((lane) => lane.key)).toEqual(["p:ana"]);
  });
});
