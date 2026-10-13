import { describe, expect, it } from "vitest";
import {
  emptyDecision,
  skillCommandSchema,
  skillDecisionSchema,
} from "../model";

describe("skill audiences", () => {
  it("migrates stored project/room shares and keeps public-profile consent", () => {
    const decision = skillDecisionSchema.parse({
      ...emptyDecision("python", "2026-10-07"),
      audiences: [
        { kind: "profile" },
        { kind: "project-people" },
        { kind: "cohort", cohortId: "october-13" },
      ],
    });
    expect(decision.audiences).toEqual([
      { kind: "community" },
      { kind: "profile" },
    ]);
  });
  it("maps retired employer/asker shares to Only me", () => {
    expect(
      skillDecisionSchema.parse({
        ...emptyDecision("python", "2026-10-07"),
        audiences: [
          { kind: "askers" },
          { kind: "application", shareId: "old-share" },
        ],
      }).audiences,
    ).toEqual([]);
  });
  it("accepts only the three current choices on commands", () => {
    for (const audiences of [
      [],
      [{ kind: "community" }],
      [{ kind: "profile" }],
    ]) {
      expect(
        skillCommandSchema.safeParse({
          action: "set-audiences",
          skill: "python",
          audiences,
        }).success,
      ).toBe(true);
    }
    for (const audiences of [
      [{ kind: "askers" }],
      [{ kind: "cohort", cohortId: "old" }],
      [{ kind: "profile" }, { kind: "community" }],
    ]) {
      expect(
        skillCommandSchema.safeParse({
          action: "set-audiences",
          skill: "python",
          audiences,
        }).success,
      ).toBe(false);
    }
  });
});
