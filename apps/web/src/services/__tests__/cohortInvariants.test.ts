import { describe, expect, it } from "vitest";

import { findNextSession } from "../cohortContextService";
import {
  assertConfirmedRoomSize,
  CohortMembershipError,
} from "../membershipService";
import type { CohortSession } from "@/types/domain";

function session(
  id: string,
  scheduledAt: string,
  status: CohortSession["status"] = "scheduled",
): CohortSession {
  return {
    id,
    cohortId: "cohort",
    index: 1,
    scheduledAt: new Date(scheduledAt),
    status,
  };
}

describe("cohort invariants", () => {
  it.each([4, 5, 6])("accepts a %i-person room", (size) => {
    expect(() => assertConfirmedRoomSize(size)).not.toThrow();
  });

  it.each([0, 3, 7, 4.5])("rejects an invalid %s-person room", (size) => {
    expect(() => assertConfirmedRoomSize(size)).toThrow(CohortMembershipError);
  });

  it("selects the nearest upcoming session by time, not index order", () => {
    const sessions = [
      { ...session("later", "2026-08-20T18:00:00Z"), index: 1 },
      { ...session("past", "2026-07-01T18:00:00Z"), index: 2 },
      { ...session("canceled", "2026-08-01T18:00:00Z", "canceled"), index: 3 },
      { ...session("next", "2026-08-05T18:00:00Z"), index: 4 },
    ];
    expect(
      findNextSession(sessions, Date.parse("2026-07-13T00:00:00Z"))?.id,
    ).toBe("next");
  });
});
