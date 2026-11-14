import { describe, expect, it } from "vitest";

import { handoffWords, runWords } from "./agentSkillsModel";

const now = Date.parse("2026-11-13T12:00:00.000Z");
const handoffs = { done: 0, failed: 0 };

describe("agent skill runs in words", () => {
  it("says nothing for a skill nothing has run", () => {
    expect(runWords({ lastRun: null, handoffs }, now)).toBeNull();
  });

  it("calls a finished hand-off done or failed, and a result by its own words", () => {
    const at = "2026-11-10T12:00:00.000Z";
    expect(
      runWords(
        {
          lastRun: { at, outcome: "done", verdict: null, tone: null },
          handoffs,
        },
        now,
      ),
    ).toEqual({ when: "3 days ago", how: "Done", tone: "good" });
    expect(
      runWords(
        {
          lastRun: { at, outcome: "failed", verdict: null, tone: null },
          handoffs,
        },
        now,
      ),
    ).toMatchObject({ how: "Failed", tone: "bad" });
    expect(
      runWords(
        {
          lastRun: {
            at: "2026-11-13T01:00:00.000Z",
            outcome: "posted",
            verdict: "81",
            tone: "yes",
          },
          handoffs,
        },
        now,
      ),
    ).toEqual({ when: "today", how: "Scored 81", tone: "good" });
  });

  it("says a verdict in the same shape as the others", () => {
    const run = (verdict: string) =>
      runWords(
        {
          lastRun: {
            at: "2026-11-10T12:00:00.000Z",
            outcome: "posted",
            verdict,
            tone: null,
          },
          handoffs,
        },
        now,
      )?.how;
    expect(run("Pass")).toBe("Passed");
    expect(run("fail")).toBe("Failed");
    expect(run("74")).toBe("Scored 74");
    expect(run("needs work")).toBe("Needs work");
  });

  it("counts hand-offs once any have finished", () => {
    expect(handoffWords({ done: 0, failed: 0 })).toBe("");
    expect(handoffWords({ done: 4, failed: 1 })).toBe("4 of 5 ok");
  });
});
