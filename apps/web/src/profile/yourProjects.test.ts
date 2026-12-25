import { describe, expect, it } from "vitest";

import { MEASURE_DAYS, projectMeasures } from "@/projectRecord/measures";

import {
  ROW_DAYS,
  shellYours,
  STRIP_DAYS,
  type ShellProjectInput,
} from "./yourProjects";

// 11:30pm in Buffalo on Sunday, December 14, 2026 (EST, UTC-5).
const NOW = new Date("2026-12-15T04:30:00Z");
const at = (daysAgo: number) => ({
  kind: "commit" as const,
  at: new Date(Date.UTC(2026, 11, 14 - daysAgo, 17)).toISOString(),
});

function project(
  id: string,
  daysAgo: number[] | null,
  quiet = false,
): ShellProjectInput {
  return {
    id,
    name: id,
    path: `/b/ada/${id}`,
    stage: "building",
    picture: null,
    readings: daysAgo
      ? {
          measures: projectMeasures(daysAgo.map(at), NOW),
          connected: ["repo"],
          quiet,
        }
      : null,
  };
}

describe("shellYours", () => {
  it("joins every project's days into one strip, a day counted once", () => {
    const yours = shellYours("Ada", [
      project("a", [0, 3]),
      project("b", [0, 5]),
    ]);
    expect(yours.strip).toHaveLength(STRIP_DAYS);
    expect(yours.daysWorked).toBe(3);
    expect(yours.strip.at(-1)).toBe(1);
    expect(yours.projects[0]?.week).toHaveLength(ROW_DAYS);
    expect(yours.projects[0]?.week).toEqual([0, 0, 0, 1, 0, 0, 1]);
    expect(yours.sourced).toBe(true);
  });

  it("paces the joined days the way a project's measures do", () => {
    const days = [0, 1, 2, 8, 15, 22];
    const one = shellYours("Ada", [project("a", days)]);
    expect(one.pace).toBe(
      projectMeasures(days.map(at), NOW).pace.at(MEASURE_DAYS - 1),
    );
  });

  it("keeps the table's quiet, and shows no dots for readings it couldn't read", () => {
    const yours = shellYours("Ada", [
      project("a", [20], true),
      project("b", null),
    ]);
    expect(yours.projects.map((p) => p.quiet)).toEqual([true, false]);
    expect(yours.projects[1]?.week).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it("asks for a source until one is connected, and says no pace below the floor", () => {
    const bare = project("a", []);
    const yours = shellYours("Ada", [
      {
        ...bare,
        readings: bare.readings && { ...bare.readings, connected: [] },
      },
    ]);
    expect(yours.sourced).toBe(false);
    expect(yours.daysWorked).toBe(0);
    expect(yours.pace).toBeNull();
  });

  it("doesn't claim nothing is connected when a project couldn't be read", () => {
    expect(shellYours("Ada", [project("a", null)]).sourced).toBeNull();
    // One that was read and has a source settles it.
    const some = [project("a", null), project("b", [0])];
    expect(shellYours("Ada", some).sourced).toBe(true);
  });
});
