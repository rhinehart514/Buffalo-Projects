import { describe, expect, it } from "vitest";

import { cycleCommandSchema, cycleRecordSchema } from "./contracts";
import { cycleProgress, transitionCycle } from "./core";

const cycle = cycleRecordSchema.parse({
  id: "cycle",
  ownerId: "person",
  revision: 1,
  createdAt: "2026-10-13T16:00:00Z",
  updatedAt: "2026-10-13T16:00:00Z",
  project: { ownerId: "person", projectId: "project" },
  mode: "own-project",
  startedOn: "2026-10-13",
  durationWeeks: 12,
  status: "running",
  pauses: [],
  endedOn: null,
});

describe("rolling individual build cycles", () => {
  it("keeps different entrants on independent clocks in the same room", () => {
    const now = new Date("2026-11-03T17:00:00Z");
    expect(cycleProgress(cycle, now).week).toBe(4);
    expect(cycleProgress({ ...cycle, startedOn: "2026-11-03" }, now).week).toBe(
      1,
    );
  });
  it("counts calendar days, not 24-hour periods across daylight-saving changes", () => {
    expect(
      cycleProgress(
        { ...cycle, startedOn: "2026-10-27" },
        new Date("2026-11-03T06:00:00Z"),
      ).activeDays,
    ).toBe(7);
    expect(
      cycleProgress(cycle, new Date("2027-01-05T17:00:00Z")),
    ).toMatchObject({ timeboxEnded: true, week: 12, remainingDays: 0 });
    expect(
      cycleProgress(cycle, new Date("2026-10-14T01:00:00Z")).activeDays,
    ).toBe(0);
  });
  it("freezes the clock while paused and resumes without resetting history", () => {
    const paused = transitionCycle(cycle, "pause", "2026-10-20");
    expect(
      cycleProgress(paused, new Date("2026-11-03T17:00:00Z")),
    ).toMatchObject({
      week: 2,
      activeDays: 7,
      pausedDays: 14,
      targetDateIsProvisional: true,
    });
    const resumed = transitionCycle(paused, "resume", "2026-11-03");
    expect(
      cycleProgress(resumed, new Date("2026-11-10T17:00:00Z")),
    ).toMatchObject({
      week: 3,
      activeDays: 14,
      pausedDays: 14,
      targetDate: "2027-01-19",
    });
  });
  it("allows early completion without claiming a successful outcome", () => {
    const finished = transitionCycle(cycle, "finish", "2026-10-20");
    expect(
      cycleProgress(finished, new Date("2027-01-05T17:00:00Z")),
    ).toMatchObject({
      activeDays: 7,
      status: "completed",
      timeboxEnded: false,
    });
    expect(() => transitionCycle(finished, "resume", "2026-10-21")).toThrow();
  });
  it("closes a pause when withdrawing and never publishes participant identity", () => {
    const withdrawn = transitionCycle(
      transitionCycle(cycle, "pause", "2026-10-20"),
      "withdraw",
      "2026-10-27",
    );
    expect(cycleRecordSchema.safeParse(withdrawn).success).toBe(true);
    expect(withdrawn.pauses[0]?.through).toBe("2026-10-27");
    expect(
      cycleCommandSchema.safeParse({
        action: "publish",
        id: "cycle",
        expectedRevision: 1,
      }).success,
    ).toBe(false);
  });
  it("rejects invalid lifecycle and caller-supplied start dates", () => {
    expect(() => transitionCycle(cycle, "resume", "2026-10-20")).toThrow();
    expect(() => transitionCycle(cycle, "pause", "2026-10-12")).toThrow();
    expect(
      cycleCommandSchema.safeParse({
        action: "start",
        id: "cycle",
        expectedRevision: 0,
        project: cycle.project,
        mode: "own-project",
        startedOn: "2020-01-01",
      }).success,
    ).toBe(false);
    expect(
      cycleRecordSchema.safeParse({
        ...cycle,
        pauses: [
          { from: "2026-10-20", through: "2026-10-27" },
          { from: "2026-10-21", through: "2026-10-28" },
        ],
      }).success,
    ).toBe(false);
  });
});
