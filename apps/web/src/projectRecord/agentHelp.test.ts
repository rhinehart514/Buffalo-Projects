import { describe, expect, it } from "vitest";

import { agentHelp } from "./agentHelp";
import { MEASURE_DAYS } from "./measures";

// Noon in Buffalo on a Monday in December (EST, UTC-5).
const now = new Date("2026-12-14T17:00:00.000Z");
const daysAgo = (days: number) =>
  new Date(now.getTime() - days * 86_400_000).toISOString();
const commit = (at: string, agents?: readonly string[]) => ({
  kind: "commit",
  at,
  data: agents ? { agents } : undefined,
});

describe("agent help", () => {
  it("shares the charts' twelve-week window", () => {
    expect(MEASURE_DAYS).toBe(84);
    expect(agentHelp([], now).commits).toHaveLength(12);
  });

  it("is null with no commits, never zero", () => {
    const help = agentHelp([{ kind: "deploy", at: daysAgo(1) }], now);
    expect(help.overall).toBeNull();
    expect(help.share.every((share) => share === null)).toBe(true);
    expect(help.agents).toEqual([]);
  });

  it("gives each week's share of commits an agent co-wrote", () => {
    const help = agentHelp(
      [
        commit(daysAgo(0), ["Claude"]),
        commit(daysAgo(1), ["Claude", "Codex"]),
        commit(daysAgo(2)),
        commit(daysAgo(3)),
        commit(daysAgo(20)),
        commit(daysAgo(83), ["Copilot"]),
        // Outside the window, in the future, or not a commit: never counted.
        commit(daysAgo(84), ["Claude"]),
        commit(daysAgo(-1), ["Claude"]),
        { kind: "note", at: daysAgo(1), data: { agents: ["Claude"] } },
      ],
      now,
    );
    expect(help.commits.reduce((a, b) => a + b, 0)).toBe(6);
    expect(help.share.at(-1)).toBe(0.5);
    expect(help.share[0]).toBe(1);
    expect(help.share.filter((s) => s === 0)).toHaveLength(1);
    expect(help.overall).toBe(3 / 6);
    expect(help.agents).toEqual([
      { agent: "Claude", commits: 2 },
      { agent: "Codex", commits: 1 },
      { agent: "Copilot", commits: 1 },
    ]);
  });

  it("counts by Buffalo day: late evening stays in its own week", () => {
    // The window's first Buffalo day is 9/22. 11pm on 9/21 (EDT) is already
    // 9/22 in UTC, and still outside; half past midnight on 9/22 is inside.
    const help = agentHelp(
      [commit("2026-09-22T03:00:00.000Z", ["Claude"])],
      now,
    );
    expect(help.overall).toBeNull();
    const inside = agentHelp(
      [commit("2026-09-22T04:30:00.000Z", ["Claude"])],
      now,
    );
    expect(inside.share[0]).toBe(1);
  });

  it("ignores agent data that isn't a known agent", () => {
    const help = agentHelp([commit(daysAgo(1), ["Sam"])], now);
    expect(help.overall).toBe(0);
  });
});
