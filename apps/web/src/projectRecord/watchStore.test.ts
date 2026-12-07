import { describe, expect, it } from "vitest";

import { jobGrant, nextRunAt, runBounded } from "./watchStore";

const project = {
  members: { ana: "owner" as const, bo: "member" as const },
  memberIds: ["ana", "bo"],
};

describe("the nightly watch run", () => {
  it("does nothing for people the project record isn't open to", () => {
    expect(jobGrant({ ownerId: "ana" }, project, {})).toBeNull();
    expect(
      jobGrant({ ownerId: "ana" }, project, {
        PROJECT_RECORD_BUILDER_IDS: "zed",
      }),
    ).toBeNull();
    expect(
      jobGrant({ ownerId: "ana" }, project, {
        PROJECT_RECORD_BUILDER_IDS: "zed, ana",
      })?.actor,
    ).toEqual({ kind: "system", job: "watch" });
    // A watch whose maker left falls to an owner, who must be open too.
    expect(
      jobGrant({ ownerId: "gone" }, project, {
        PROJECT_RECORD_BUILDER_IDS: "bo",
      }),
    ).toBeNull();
  });

  it("is due again before the next night's run, whenever tonight's ran", () => {
    const tonight = new Date("2026-12-07T04:07:00.000Z");
    const due = Date.parse(nextRunAt(tonight));
    // Tomorrow's cron, even a few minutes early, finds it due.
    expect(due).toBeLessThanOrEqual(Date.parse("2026-12-08T04:00:00.000Z"));
    // And it isn't due again later tonight.
    expect(due).toBeGreaterThan(Date.parse("2026-12-07T16:00:00.000Z"));
  });

  it("reads a few at once and starts nothing once time is short", async () => {
    let clock = 0;
    let running = 0;
    let most = 0;
    const results = await runBounded(
      Array.from({ length: 20 }, (_, i) => i),
      async (i) => {
        running += 1;
        most = Math.max(most, running);
        await new Promise((done) => setTimeout(done, 1));
        clock += 10;
        running -= 1;
        return i;
      },
      { concurrency: 5, stillTime: () => clock < 60 },
    );
    expect(most).toBe(5);
    const started = results.filter((r) => r !== "unstarted");
    expect(started.length).toBeGreaterThanOrEqual(6);
    expect(started.length).toBeLessThan(20);
    expect(results.at(-1)).toBe("unstarted");
  });
});
