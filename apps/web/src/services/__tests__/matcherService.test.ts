import { describe, expect, it } from "vitest";

import { proposeGroups, type MatcherApplicant } from "../matcherService";
import type { SkillLevel } from "@/types/domain";

function applicant(id: string, skillLevel: SkillLevel): MatcherApplicant {
  return {
    builderId: id,
    signals: {
      stuckOn: "deploys",
      wantToLearnNext: "design",
      currentBuild: "an app",
      skillLevel,
    },
  };
}

describe("matcherService.proposeGroups", () => {
  it("returns no groups for no applicants", () => {
    expect(proposeGroups([])).toEqual([]);
  });

  it("puts a handful of builders in one room", () => {
    const groups = proposeGroups([
      applicant("a", "new"),
      applicant("b", "some"),
      applicant("c", "experienced"),
    ]);
    expect(groups).toHaveLength(1);
    expect([...groups[0]!.memberIds].sort()).toEqual(["a", "b", "c"]);
  });

  it("places every applicant exactly once, in 4-6-person rooms", () => {
    const apps = Array.from({ length: 11 }, (_, i) =>
      applicant(`b${i}`, (["new", "some", "experienced"] as const)[i % 3]!),
    );
    const groups = proposeGroups(apps);
    const all = groups.flatMap((g) => g.memberIds);
    expect(all).toHaveLength(11);
    expect(new Set(all).size).toBe(11); // no builder in two rooms
    expect(groups.length).toBe(2); // round(11 / 5)
    for (const g of groups) {
      expect(g.memberIds.length).toBeGreaterThanOrEqual(4);
      expect(g.memberIds.length).toBeLessThanOrEqual(6);
    }
  });

  it("is deterministic — same input, same proposal", () => {
    const apps = Array.from({ length: 8 }, (_, i) =>
      applicant(`c${i}`, "some"),
    );
    expect(proposeGroups(apps)).toEqual(proposeGroups(apps));
  });
});
