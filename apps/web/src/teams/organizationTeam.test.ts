import { describe, expect, it } from "vitest";

import { joinOrganizationTeam, readTeam, teamMembers } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-11-15T12:00:00.000Z");
const moog = { organizationId: "organization:moog", name: "Moog" };

describe("an Organization's team", () => {
  it("starts with the first person granted the page, who owns it, and links the Organization to it", async () => {
    const { db } = createFirestoreFixture();
    const { teamId, started } = await joinOrganizationTeam(
      { ...moog, uid: "avery" },
      { db, now },
    );
    expect(started).toBe(true);
    const link = await db
      .collection("organizationTeams")
      .doc(moog.organizationId)
      .get();
    expect(link.data()).toMatchObject({ teamId });
    const team = await readTeam(teamId, db);
    expect(team?.name).toBe("Moog");
    expect(team?.organizationId).toBe(moog.organizationId);
    expect((await teamMembers(teamId, db)).map((m) => [m.uid, m.role])).toEqual(
      [["avery", "owner"]],
    );
  });

  it("brings the next person granted the page onto the same team, once", async () => {
    const { db } = createFirestoreFixture();
    const first = await joinOrganizationTeam(
      { ...moog, uid: "avery" },
      { db, now },
    );
    const second = await joinOrganizationTeam(
      { ...moog, uid: "blake" },
      { db, now },
    );
    await joinOrganizationTeam({ ...moog, uid: "blake" }, { db, now });
    expect(second).toEqual({ teamId: first.teamId, started: false });
    expect(
      (await teamMembers(first.teamId, db)).map((m) => [m.uid, m.role]).sort(),
    ).toEqual([
      ["avery", "owner"],
      ["blake", "member"],
    ]);
  });
});
