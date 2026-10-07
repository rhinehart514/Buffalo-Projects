import { describe, expect, it, vi } from "vitest";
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
      readWeeklyMembership: async () => false,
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
      readWeeklyMembership: async () => false,
    });
    expect(await read("owner", "reader")).toBe(false);
    expect(statuses).not.toHaveBeenCalled();
  });
  it("requires both people to have a live weekly-room signup", async () => {
    const members = new Set(["reader"]);
    const read = createSkillsRoomReader({
      readCohorts: async () => [],
      readParticipantStatus: async () => null,
      readWeeklyMembership: async (uid) => members.has(uid),
    });
    expect(await read("owner", "reader")).toBe(false);
    members.add("owner");
    expect(await read("owner", "reader")).toBe(true);
    members.delete("reader");
    expect(await read("owner", "reader")).toBe(false);
  });
});
