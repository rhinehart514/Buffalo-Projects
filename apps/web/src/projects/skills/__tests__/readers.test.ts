import { describe, expect, it, vi } from "vitest";
import type { CohortInterestStatus } from "@buffalo/schema";
import { createSkillsRoomReader } from "../readers";

describe("skills room membership", () => {
  it("requires both people to remain active in a shared cohort", async () => {
    const statuses = new Map<string, "active" | "left">([
      ["owner", "active"],
      ["reader", "active"],
    ]);
    const read = createSkillsRoomReader({
      readCohorts: async () => [{ id: "room", lifecycle: "active" }],
      readParticipantStatus: async (_cohortId, uid) =>
        statuses.get(uid) ?? null,
      readWeeklyMembershipStatus: async () => null,
    });
    expect(await read("owner", "reader")).toBe(true);
    statuses.set("reader", "left");
    expect(await read("owner", "reader")).toBe(false);
    statuses.set("reader", "active");
    statuses.set("owner", "left");
    expect(await read("owner", "reader")).toBe(false);
  });
  it("does not treat a closed cohort as a current room", async () => {
    const statuses = vi.fn(async () => "active" as const);
    const read = createSkillsRoomReader({
      readCohorts: async () => [{ id: "room", lifecycle: "closed" }],
      readParticipantStatus: statuses,
      readWeeklyMembershipStatus: async () => null,
    });
    expect(await read("owner", "reader")).toBe(false);
    expect(statuses).not.toHaveBeenCalled();
  });
  it("requires confirmed weekly membership and rechecks withdrawal", async () => {
    const members = new Map<string, CohortInterestStatus>([
      ["reader", "active"],
    ]);
    const read = createSkillsRoomReader({
      readCohorts: async () => [],
      readParticipantStatus: async () => null,
      readWeeklyMembershipStatus: async (uid) => members.get(uid) ?? null,
    });
    expect(await read("owner", "reader")).toBe(false);
    members.set("owner", "pending");
    expect(await read("owner", "reader")).toBe(false);
    members.set("owner", "active");
    expect(await read("owner", "reader")).toBe(true);
    members.set("reader", "pending");
    expect(await read("owner", "reader")).toBe(false);
    members.set("reader", "active");
    expect(await read("owner", "reader")).toBe(true);
    members.set("reader", "unsubscribed");
    expect(await read("owner", "reader")).toBe(false);
  });
});
