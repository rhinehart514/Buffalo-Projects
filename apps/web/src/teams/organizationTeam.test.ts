import { afterEach, describe, expect, it, vi } from "vitest";

import {
  acceptInvite,
  createInvite,
  joinOrganizationTeam,
  readTeam,
  removeMember,
  teamForOrganization,
  teamMembers,
} from "./store";
import { organizationForTeam, teamView, type TeamReaders } from "./view";

import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import { EMPTY_INTEREST } from "@/interest/contracts";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-11-15T12:00:00.000Z");
const moog = { organizationId: "organization:moog", name: "Moog" };

function projection(): OrganizationPublicProjectionV1 {
  return {
    schemaVersion: 1,
    projectionVersion: "1.0.0",
    generatedAt: now.toISOString(),
    organization: {
      id: moog.organizationId,
      slug: "moog",
      displayName: "Moog",
      aliases: [],
      identityState: "reviewed",
      lifecycle: "active",
      stewardship: "stewarded",
      canonicalWebsite: "https://www.moog.com",
      authoredDescription: null,
      authoredLinks: [],
      revision: 3,
    },
    jobs: [
      {
        recordType: "jobs.opening",
        recordId: "older",
        title: "Test Technician",
        href: "/jobs/older",
        locationLabel: "Elma, NY",
        sourceId: "moog-careers",
        sourceUrl: null,
        observedAt: "2026-11-01T00:00:00.000Z",
      },
      {
        recordType: "jobs.opening",
        recordId: "newer",
        title: "Controls Engineer",
        href: "/jobs/newer",
        locationLabel: "East Aurora, NY",
        sourceId: "moog-careers",
        sourceUrl: null,
        observedAt: "2026-11-14T00:00:00.000Z",
      },
    ],
    events: [
      {
        recordType: "events.event",
        recordId: "past",
        name: "Last month's open house",
        href: "/events/past",
        occurrenceDates: ["2026-10-20"],
        venueLabel: null,
        sourceId: "moog-events",
        sourceUrl: null,
        observedAt: now.toISOString(),
      },
      {
        recordType: "events.event",
        recordId: "series",
        name: "Engineering night",
        href: "/events/series",
        occurrenceDates: ["2026-11-10", "2026-12-08", "2026-11-24"],
        venueLabel: "Seneca One",
        sourceId: "moog-events",
        sourceUrl: null,
        observedAt: now.toISOString(),
      },
    ],
    sources: [],
    observedLocations: [],
    corrections: { href: "/organizations/moog/corrections", note: "" },
  };
}

describe("an Organization's team", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts with the first person granted the page, who owns it, and links the Organization to it", async () => {
    const { db } = createFirestoreFixture();
    const { teamId, started } = await joinOrganizationTeam(
      { ...moog, uid: "avery" },
      { db, now },
    );
    expect(started).toBe(true);
    expect(await teamForOrganization(moog.organizationId, db)).toBe(teamId);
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

  it("frees the Organization when its team ends, so the next grant starts a new one", async () => {
    const { db } = createFirestoreFixture();
    const { teamId } = await joinOrganizationTeam(
      { ...moog, uid: "avery" },
      { db, now },
    );
    await removeMember(teamId, "avery", "avery", db);
    expect(await teamForOrganization(moog.organizationId, db)).toBeNull();
    const again = await joinOrganizationTeam(
      { ...moog, uid: "blake" },
      { db, now },
    );
    expect(again.started).toBe(true);
    expect(again.teamId).not.toBe(teamId);
  });

  it("lets a teammate invited by link see the Organization's roles and events, newest roles first and events at their next date", async () => {
    // The view picks each event's next date from today, so today is pinned.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const { db } = createFirestoreFixture();
    const { teamId } = await joinOrganizationTeam(
      { ...moog, uid: "avery" },
      { db, now },
    );
    await createInvite(teamId, "avery", "", { db, now });
    const readers: TeamReaders = {
      name: async (uid) => uid,
      state: async () => null,
      checks: async () => [],
      handoffs: async () => [],
      organization: async (id) =>
        id === moog.organizationId ? projection() : null,
      interest: async () => EMPTY_INTEREST,
    };
    const view = await teamView(teamId, "avery", readers, db);
    expect(view.organization?.name).toBe("Moog");
    expect(view.organization?.pageHref).toBe("/organizations/moog");
    expect(view.organization?.roles.map((role) => role.title)).toEqual([
      "Controls Engineer",
      "Test Technician",
    ]);
    expect(view.organization?.events).toEqual([
      {
        id: "series",
        name: "Engineering night",
        href: "/events/series",
        date: "2026-11-24",
        where: "Seneca One",
      },
    ]);
    expect(view.organization?.eventCount).toBe(1);
  });

  it("shows no Organization on an ordinary team, and survives an unreadable record", async () => {
    expect(organizationForTeam(projection(), "2027-01-01").events).toEqual([]);
    const { db } = createFirestoreFixture();
    const { teamId } = await joinOrganizationTeam(
      { ...moog, uid: "avery" },
      { db, now },
    );
    const view = await teamView(
      teamId,
      "avery",
      {
        name: async (uid) => uid,
        state: async () => null,
        checks: async () => [],
        handoffs: async () => [],
        organization: async () => {
          throw new Error("record store down");
        },
        interest: async () => EMPTY_INTEREST,
      },
      db,
    );
    expect(view.organization).toBeNull();
  });
});

describe("an Organization's team and its grants", () => {
  async function grantsOf(db: ReturnType<typeof createFirestoreFixture>["db"]) {
    const snapshot = await db
      .collection("organizationsV2")
      .doc(moog.organizationId)
      .collection("grants")
      .get();
    return snapshot.docs.map((doc) => doc.data());
  }

  it("gives whoever joins by the owner's link a steward grant, and takes it back when they leave", async () => {
    const { db } = createFirestoreFixture();
    const { teamId } = await joinOrganizationTeam(
      { ...moog, uid: "avery" },
      { db, now },
    );
    const invite = await createInvite(teamId, "avery", "Blake", { db, now });
    await acceptInvite(invite.token, "blake", { db, now });
    expect(await grantsOf(db)).toEqual([
      expect.objectContaining({
        subjectId: "blake",
        role: "steward",
        status: "active",
        issuerId: `team:${teamId}`,
      }),
    ]);
    await removeMember(teamId, "avery", "blake", db);
    expect(await grantsOf(db)).toEqual([
      expect.objectContaining({ subjectId: "blake", status: "revoked" }),
    ]);
  });

  it("never takes back a grant the team didn't give", async () => {
    const { db } = createFirestoreFixture();
    await db
      .collection("organizationsV2")
      .doc(moog.organizationId)
      .collection("grants")
      .doc("grant:claim")
      .set({
        schemaVersion: 1,
        id: "grant:claim",
        organizationId: moog.organizationId,
        subjectId: "avery",
        subjectKind: "person",
        role: "owner",
        issuerId: "reply-link",
        status: "active",
        effectiveAt: now.toISOString(),
        expiresAt: null,
        revokedAt: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        revision: 0,
      });
    const { teamId } = await joinOrganizationTeam(
      { ...moog, uid: "avery" },
      { db, now },
    );
    const invite = await createInvite(teamId, "avery", "", { db, now });
    await acceptInvite(invite.token, "blake", { db, now });
    await removeMember(teamId, "avery", "avery", db).catch(() => undefined);
    const grants = await grantsOf(db);
    expect(grants).toContainEqual(
      expect.objectContaining({ subjectId: "avery", status: "active" }),
    );
  });
});
