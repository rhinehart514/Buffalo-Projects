import { describe, expect, it, vi } from "vitest";
import type { CohortInterestStatus } from "@buffalo/schema";
import {
  createSkillsRoomDependencies,
  createSkillsRoomReader,
  type SkillsRoomSources,
} from "../readers";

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

describe("live skills room sources", () => {
  function sources(overrides: Partial<SkillsRoomSources> = {}) {
    const weekly = vi.fn(async (_email: string) => "active" as const);
    return {
      weekly,
      sources: {
        cohorts: () => ({
          listCohortsForSubject: async () => [
            { id: "room", lifecycle: "active" as const },
          ],
          getParticipantForSubject: async (_cohortId: string, uid: string) =>
            uid === "owner" ? { status: "active" as const } : null,
        }),
        getBuilder: async (uid: string) =>
          uid === "owner" ? { email: "owner@example.com" } : null,
        readWeeklyMembershipStatus: weekly,
        ...overrides,
      },
    };
  }

  it("reads cohorts and participant status for the subject", async () => {
    const live = createSkillsRoomDependencies(sources().sources);
    expect(await live.readCohorts("owner")).toEqual([
      { id: "room", lifecycle: "active" },
    ]);
    expect(await live.readParticipantStatus("room", "owner")).toBe("active");
    expect(await live.readParticipantStatus("room", "stranger")).toBeNull();
  });

  it("treats a repository without subject listing as no cohorts", async () => {
    const live = createSkillsRoomDependencies(
      sources({
        cohorts: () => ({ getParticipantForSubject: async () => null }),
      }).sources,
    );
    expect(await live.readCohorts("owner")).toEqual([]);
  });

  it("checks weekly membership by the Builder's email only when one exists", async () => {
    const { sources: io, weekly } = sources();
    const live = createSkillsRoomDependencies(io);
    expect(await live.readWeeklyMembershipStatus("owner")).toBe("active");
    expect(weekly).toHaveBeenCalledWith("owner@example.com");
    expect(await live.readWeeklyMembershipStatus("no-record")).toBeNull();
    expect(weekly).toHaveBeenCalledOnce();
  });
});
