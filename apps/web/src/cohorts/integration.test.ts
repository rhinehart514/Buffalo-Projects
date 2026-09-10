import { describe, expect, it } from "vitest";

import { getPrivateCohort } from "./capabilities";
import { cohortMeetingCreateCommandSchema } from "./contracts";
import { createFirestoreCohortRepository } from "./repository";
import { publishCohortSession } from "./sessions";
import { listCohortWork, shareCohortWork, withdrawCohortWork } from "./work";

import { spaceRequestFixture } from "@/spaces/testFixtures";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = "2026-09-10T12:00:00.000Z";
async function setup() {
  const fixture = createFirestoreFixture();
  const repository = createFirestoreCohortRepository(
    fixture.db,
    () => new Date(now),
  );
  const cohort = await repository.createCohort(
    {
      schemaVersion: 1,
      id: "test-cohort",
      name: "Builder group",
      purpose: "Make progress",
      cadence: null,
      convenerSubjectId: "host",
    },
    { actorSubjectId: "host", reason: "Create", now },
  );
  return { ...fixture, repository, cohort };
}
const contribution = {
  id: "6239bd13-3bdd-4d55-ab4c-396f6ddcc021",
  title: "A bottleneck",
  authorName: "Alex",
  body: "The reviewed text only",
  kind: "ask" as const,
  url: null,
  meetingId: null,
};

describe("cohort integration boundaries", () => {
  it("supports physical sessions without video links, with a required location", () => {
    const input = {
      schemaVersion: 1,
      title: "Work together",
      startsAt: "2026-10-13T22:00:00Z",
      endsAt: "2026-10-13T23:00:00Z",
      provider: "in-person",
      meetingUrl: null,
      location: "469 Franklin, confirmed with host",
    };
    expect(cohortMeetingCreateCommandSchema.safeParse(input).success).toBe(
      true,
    );
    expect(
      cohortMeetingCreateCommandSchema.safeParse({ ...input, location: null })
        .success,
    ).toBe(false);
    expect(
      cohortMeetingCreateCommandSchema.safeParse({
        ...input,
        provider: "external",
      }).success,
    ).toBe(false);
  });
  it("keeps selected work inside membership, supports retries, and allows only the author to withdraw", async () => {
    const { db } = await setup();
    await shareCohortWork("test-cohort", "host", contribution, db);
    await shareCohortWork("test-cohort", "host", contribution, db);
    const visible = await listCohortWork("test-cohort", "host", db);
    expect(visible).toHaveLength(1);
    expect(visible[0]).not.toHaveProperty("subjectId");
    await expect(listCohortWork("test-cohort", "outsider", db)).rejects.toThrow(
      "unavailable",
    );
    await expect(
      shareCohortWork("test-cohort", "outsider", contribution, db),
    ).rejects.toThrow("unavailable");
    await expect(
      withdrawCohortWork("test-cohort", "outsider", contribution.id, db),
    ).rejects.toThrow("unavailable");
    await withdrawCohortWork("test-cohort", "host", contribution.id, db);
    expect(await listCohortWork("test-cohort", "host", db)).toEqual([]);
    await expect(
      shareCohortWork("test-cohort", "host", contribution, db),
    ).rejects.toThrow("withdrawn");
  });
  it("rejects references to a session outside the group", async () => {
    const { db } = await setup();
    await expect(
      shareCohortWork(
        "test-cohort",
        "host",
        { ...contribution, meetingId: "other-session" },
        db,
      ),
    ).rejects.toThrow("Choose a session");
  });
  it("recomputes the next meeting when sessions complete or cancel", async () => {
    const { repository } = await setup();
    const input = {
      schemaVersion: 1 as const,
      title: "Session",
      provider: "in-person" as const,
      meetingUrl: null,
      location: "Confirmed location",
    };
    await repository.createMeeting(
      "test-cohort",
      {
        ...input,
        id: "first",
        startsAt: "2026-10-13T22:00:00Z",
        endsAt: "2026-10-13T23:00:00Z",
      },
      { actorSubjectId: "host", expectedRevision: 1, reason: "Schedule", now },
    );
    await repository.createMeeting(
      "test-cohort",
      {
        ...input,
        id: "second",
        startsAt: "2026-10-20T22:00:00Z",
        endsAt: "2026-10-20T23:00:00Z",
      },
      { actorSubjectId: "host", expectedRevision: 2, reason: "Schedule", now },
    );
    await repository.updateMeetingStatus("test-cohort", "first", "completed", {
      actorSubjectId: "host",
      expectedRevision: 3,
      reason: "Complete",
      now,
    });
    expect(
      (await repository.getCohort("test-cohort"))?.nextMeeting?.startsAt,
    ).toBe("2026-10-20T22:00:00Z");
    await repository.updateMeetingStatus("test-cohort", "second", "cancelled", {
      actorSubjectId: "host",
      expectedRevision: 4,
      reason: "Cancel",
      now,
    });
    expect((await repository.getCohort("test-cohort"))?.nextMeeting).toBeNull();
  });
  it("requires a published cohort before publishing a session", async () => {
    const { db } = await setup();
    await expect(
      publishCohortSession(
        "test-cohort",
        "host",
        {
          meetingId: "session",
          description: "Public description",
          registrationUrl: "https://example.com/register",
          spaceId: null,
          spaceRequestId: null,
        },
        db,
      ),
    ).rejects.toThrow("Publish the cohort summary");
    await expect(
      publishCohortSession(
        "test-cohort",
        "outsider",
        { meetingId: "session", withdraw: true },
        db,
      ),
    ).rejects.toThrow("unavailable");
  });
  it("requires a current accepted Space request for this cohort and session window", async () => {
    const { db, repository, values, cohort } = await setup();
    values.set("cohortsV2/test-cohort", {
      ...cohort,
      lifecycle: "active",
      visibility: "public-summary",
      slug: "test-group",
    });
    await repository.createMeeting(
      "test-cohort",
      {
        schemaVersion: 1,
        id: "session",
        title: "Working session",
        startsAt: "2099-10-13T22:00:00Z",
        endsAt: "2099-10-13T23:00:00Z",
        provider: "in-person",
        meetingUrl: null,
        location: "Private arrival instructions",
      },
      { actorSubjectId: "host", expectedRevision: 1, reason: "Schedule", now },
    );
    const request = spaceRequestFixture({
      requesterId: "test-cohort",
      requestedStartsAt: "2099-10-13T21:00:00Z",
      requestedEndsAt: "2099-10-14T00:00:00Z",
    });
    values.set("spacesV2/space:one/useRequests/request:one", request);
    const input = {
      meetingId: "session",
      description: "A public workshop",
      registrationUrl: "https://example.com/register",
      spaceId: "space:one",
      spaceRequestId: "request:one",
    };
    await expect(
      publishCohortSession("test-cohort", "host", input, db),
    ).rejects.toThrow("Space must accept");
    values.set("spacesV2/space:one/useRequests/request:one", {
      ...request,
      status: "accepted",
      requesterId: "other-group",
    });
    await expect(
      publishCohortSession("test-cohort", "host", input, db),
    ).rejects.toThrow("Space must accept");
    values.set("spacesV2/space:one/useRequests/request:one", {
      ...request,
      status: "accepted",
    });
    await publishCohortSession("test-cohort", "host", input, db);
    expect(
      values.get("cohortsV2/test-cohort/sessionPublications/session"),
    ).toEqual(input);
    await repository.updateMeeting!(
      "test-cohort",
      "session",
      { endsAt: "2099-10-14T01:00:00Z" },
      {
        actorSubjectId: "host",
        expectedRevision: 2,
        reason: "Reschedule",
        now,
      },
    );
    expect(
      values.has("cohortsV2/test-cohort/sessionPublications/session"),
    ).toBe(false);
    await expect(
      publishCohortSession("test-cohort", "host", input, db),
    ).rejects.toThrow("Space must accept");
  });
  it("removes shared-work access when the author leaves while retaining author withdrawal", async () => {
    const { db, repository, values } = await setup();
    await shareCohortWork("test-cohort", "host", contribution, db);
    const grant = (await repository.listGrants("test-cohort"))[0]!;
    values.set(`cohortsV2/test-cohort/grants/${grant.id}`, {
      ...grant,
      status: "revoked",
      revokedAt: now,
    });
    await expect(listCohortWork("test-cohort", "host", db)).rejects.toThrow(
      "unavailable",
    );
    await withdrawCohortWork("test-cohort", "host", contribution.id, db);
    expect(values.has(`cohortsV2/test-cohort/work/${contribution.id}`)).toBe(
      false,
    );
  });
  it("lets an active group publish and a paused group resume", async () => {
    const { repository } = await setup();
    await repository.createParticipant(
      "test-cohort",
      {
        schemaVersion: 1,
        subjectId: "member",
        role: "participant",
        notificationPermission: "none",
        publicDisplay: { enabled: false, name: null },
      },
      {
        actorSubjectId: "host",
        expectedRevision: 1,
        reason: "Accepted participant",
        now,
      },
    );
    for (const [index, changes] of [
      { lifecycle: "active" },
      { visibility: "public-summary", slug: "test-public" },
      { lifecycle: "paused", visibility: "private" },
      { lifecycle: "active" },
      { visibility: "public-summary" },
    ].entries()) {
      await repository.updateCohort(
        "test-cohort",
        {
          schemaVersion: 1,
          expectedRevision: index + 2,
          ...changes,
        } as Parameters<typeof repository.updateCohort>[1],
        {
          actorSubjectId: "host",
          expectedRevision: index + 2,
          reason: "Lifecycle",
          now,
        },
      );
    }
    expect((await repository.getCohort("test-cohort"))?.visibility).toBe(
      "public-summary",
    );
  });
  it("shows invitation addresses only to conveners, without exposing subject bindings", async () => {
    const { repository } = await setup();
    const invitation = await repository.createInvitation(
      "test-cohort",
      {
        tokenHash: "a".repeat(64),
        invitedAddress: "member@example.com",
        intendedRole: "participant",
        expiresAt: "2099-01-01T00:00:00Z",
      },
      { actorSubjectId: "host", expectedRevision: 1, reason: "Invite", now },
    );
    await repository.acceptInvitation(
      "test-cohort",
      invitation.id,
      {
        tokenHash: "a".repeat(64),
        address: "member@example.com",
        subjectId: "member",
      },
      { actorSubjectId: "member", expectedRevision: 2, reason: "Accept", now },
    );
    const host = await getPrivateCohort(
      { repository, subjectId: "host", now },
      "test-cohort",
    );
    const member = await getPrivateCohort(
      { repository, subjectId: "member", now },
      "test-cohort",
    );
    expect(
      host.participants.some(
        (person) => person.invitationAddress === "member@example.com",
      ),
    ).toBe(true);
    expect(member.participants).toHaveLength(1);
    expect(member.participants[0]?.isSelf).toBe(true);
    expect(member.participants[0]).not.toHaveProperty("invitationAddress");
    expect(member.participants[0]).not.toHaveProperty("subjectId");
  });
});
