import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { createFirestoreFixture } from "@/test/firestoreFixture";

import {
  COHORT_SPACE_REQUESTS_COLLECTION,
  CohortNotFoundError,
  CohortRepositoryError,
  CohortRevisionConflictError,
  createFirestoreCohortRepository,
  type CohortCreateRepositoryInput,
  type CohortMutationContext,
} from "./repository";

const NOW = "2026-09-02T12:00:00.000Z";
const LATER = "2026-09-03T12:00:00.000Z";
const COHORT_ID = "cohort:one";
const CONVENER = "person:convener";

function requestRevisionId(requestId: string): string {
  return `request-${createHash("sha256").update(requestId).digest("hex").slice(0, 32)}`;
}

const context = (
  overrides: Partial<CohortMutationContext> = {},
): CohortMutationContext => ({
  actorSubjectId: CONVENER,
  expectedRevision: 1,
  reason: "Test mutation",
  now: NOW,
  ...overrides,
});

function createInput(overrides: Partial<CohortCreateRepositoryInput> = {}) {
  return {
    schemaVersion: 1 as const,
    id: COHORT_ID,
    convenerSubjectId: CONVENER,
    name: "Working room",
    purpose: "Continue useful work together.",
    cadence: "Every week",
    ...overrides,
  };
}

describe("FirestoreCohortRepository", () => {
  it("creates a private Cohort with its convener records and revision", async () => {
    const fixture = createFirestoreFixture();
    const repository = createFirestoreCohortRepository(fixture.db);

    const created = await repository.createCohort(createInput(), {
      actorSubjectId: CONVENER,
      reason: "Create Cohort",
      requestId: "request:create-one",
      now: NOW,
    });

    expect(created).toMatchObject({
      id: COHORT_ID,
      lifecycle: "forming",
      visibility: "private",
      revision: 1,
      createdAt: NOW,
    });
    await expect(repository.getCohort(COHORT_ID)).resolves.toEqual(created);
    await expect(repository.listCohorts()).resolves.toEqual([created]);

    const participants = await repository.listParticipants(COHORT_ID);
    expect(participants).toHaveLength(1);
    expect(participants[0]).toMatchObject({
      subjectId: CONVENER,
      role: "convener",
      status: "active",
    });
    await expect(
      repository.getParticipant(COHORT_ID, participants[0]?.id ?? ""),
    ).resolves.toEqual(participants[0]);
    await expect(
      repository.getParticipant(COHORT_ID, "participant:missing"),
    ).resolves.toBeNull();
    await expect(
      repository.getParticipantForSubject(COHORT_ID, CONVENER),
    ).resolves.toEqual(participants[0]);

    const grants = await repository.listGrants(COHORT_ID);
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatchObject({
      subjectId: CONVENER,
      role: "convener",
      status: "active",
    });
    await expect(
      repository.getGrant(COHORT_ID, grants[0]?.id ?? ""),
    ).resolves.toEqual(grants[0]);
    await expect(
      repository.getGrant(COHORT_ID, "grant:missing"),
    ).resolves.toBeNull();
    await expect(
      repository.getGrantForSubject(COHORT_ID, CONVENER),
    ).resolves.toEqual(grants[0]);

    const revisions = await repository.listRevisions(COHORT_ID);
    expect(revisions).toHaveLength(1);
    expect(revisions[0]).toMatchObject({
      aggregateRevision: 1,
      requestId: "request:create-one",
      changedFieldNames: ["cohort", "convenerParticipant", "convenerGrant"],
    });

    await expect(
      repository.createCohort(createInput(), {
        actorSubjectId: CONVENER,
        reason: "Retry Create Cohort",
        requestId: "request:create-one",
        now: NOW,
      }),
    ).resolves.toEqual(created);
    await expect(
      repository.createCohort(createInput(), {
        actorSubjectId: CONVENER,
        reason: "Reuse Cohort id",
        requestId: "request:create-two",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "already-exists" });
    fixture.seed(
      `cohortsV2/cohort:conflict/revisions/${requestRevisionId("request:conflict")}`,
      {},
    );
    await expect(
      repository.createCohort(createInput({ id: "cohort:conflict" }), {
        actorSubjectId: CONVENER,
        reason: "Conflicting request",
        requestId: "request:conflict",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "idempotency-conflict" });
    const revoked = await repository.revokeGrant(
      COHORT_ID,
      grants[0]?.id ?? "",
      context({ expectedRevision: 1, now: LATER }),
    );
    expect(revoked).toMatchObject({ status: "revoked", revision: 2 });
    await expect(
      repository.getGrantForSubject(COHORT_ID, CONVENER),
    ).resolves.toBeNull();
    await expect(
      repository.revokeGrant(
        COHORT_ID,
        "grant:missing",
        context({ expectedRevision: 2, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "not-found" });
    await expect(
      repository.revokeGrant(
        "cohort:missing",
        "grant:missing",
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toBeInstanceOf(CohortNotFoundError);
  });

  it("updates with revision and publication invariants, including slug ownership", async () => {
    const fixture = createFirestoreFixture();
    const repository = createFirestoreCohortRepository(fixture.db);
    await repository.createCohort(createInput(), {
      actorSubjectId: CONVENER,
      reason: "Create Cohort",
      now: NOW,
    });

    await expect(
      repository.updateCohort(
        "cohort:missing",
        { schemaVersion: 1, expectedRevision: 1, name: "Missing" },
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toBeInstanceOf(CohortNotFoundError);
    await expect(
      repository.updateCohort(
        COHORT_ID,
        { schemaVersion: 1, expectedRevision: 1, lifecycle: "active" },
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "invariant-violation" });

    await expect(
      repository.updateCohort(
        COHORT_ID,
        {
          schemaVersion: 1,
          expectedRevision: 1,
          visibility: "public-summary",
        },
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "invariant-violation" });

    const participant = await repository.createParticipant(
      COHORT_ID,
      {
        schemaVersion: 1,
        subjectId: "person:second",
        role: "participant",
        notificationPermission: "updates",
        publicDisplay: { enabled: false, name: null },
      },
      context({ expectedRevision: 1, now: LATER }),
    );
    expect(participant.subjectId).toBe("person:second");

    const active = await repository.updateCohort(
      COHORT_ID,
      {
        schemaVersion: 1,
        expectedRevision: 2,
        lifecycle: "active",
        visibility: "public-summary",
        slug: "working-room",
      },
      context({ expectedRevision: 2, now: LATER, requestId: "publish-one" }),
    );
    expect(active).toMatchObject({
      lifecycle: "active",
      visibility: "public-summary",
      slug: "working-room",
      revision: 3,
    });
    expect(fixture.values.get("cohortSlugClaims/working-room")).toMatchObject({
      cohortId: COHORT_ID,
    });

    await expect(
      repository.updateCohort(
        COHORT_ID,
        { schemaVersion: 1, expectedRevision: 2, name: "Stale" },
        context({ expectedRevision: 2, now: LATER }),
      ),
    ).rejects.toBeInstanceOf(CohortRevisionConflictError);

    const second = await repository.createCohort(
      createInput({ id: "cohort:two", name: "Second room" }),
      { actorSubjectId: CONVENER, reason: "Create second", now: NOW },
    );
    await expect(repository.listCohorts()).resolves.toHaveLength(2);
    await expect(
      repository.updateCohort(
        second.id,
        {
          schemaVersion: 1,
          expectedRevision: 1,
          slug: "working-room",
        },
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "already-exists" });

    const renamed = await repository.updateCohort(
      COHORT_ID,
      {
        schemaVersion: 1,
        expectedRevision: 3,
        slug: "continued-room",
      },
      context({ expectedRevision: 3, now: LATER }),
    );
    expect(renamed.slug).toBe("continued-room");
    expect(fixture.values.has("cohortSlugClaims/working-room")).toBe(false);
    expect(fixture.values.has("cohortSlugClaims/continued-room")).toBe(true);

    const detailed = await repository.updateCohort(
      COHORT_ID,
      {
        schemaVersion: 1,
        expectedRevision: 4,
        name: "A more useful room",
        convenerOrganizationId: "organization:one",
        purpose: "Build and review useful work.",
        cadence: "Every other week",
        nextMeeting: {
          startsAt: "2026-09-10T16:00:00.000Z",
          endsAt: "2026-09-10T17:00:00.000Z",
        },
        acceptedSpaceIds: ["space:469"],
      },
      context({ expectedRevision: 4, now: LATER }),
    );
    expect(detailed).toMatchObject({
      name: "A more useful room",
      convenerOrganizationId: "organization:one",
      purpose: "Build and review useful work.",
      cadence: "Every other week",
      acceptedSpaceIds: ["space:469"],
      revision: 5,
    });
    await expect(
      repository.updateCohort(
        COHORT_ID,
        { schemaVersion: 1, expectedRevision: 5, slug: null },
        context({ expectedRevision: 5, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "invariant-violation" });
  });

  it("normalizes Firestore timestamp values and rejects malformed records", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed(`cohortsV2/${COHORT_ID}`, {
      schemaVersion: 1,
      id: COHORT_ID,
      slug: null,
      name: "Stored room",
      lifecycle: "forming",
      visibility: "private",
      convenerOrganizationId: null,
      purpose: null,
      cadence: null,
      nextMeeting: null,
      acceptedSpaceIds: [],
      createdAt: { toDate: () => new Date(NOW) },
      updatedAt: { seconds: Math.floor(Date.parse(NOW) / 1000) },
      revision: 1,
    });
    const storedCohort = fixture.values.get(`cohortsV2/${COHORT_ID}`);
    fixture.seed("cohortsV2/cohort:date-value", {
      ...storedCohort,
      id: "cohort:date-value",
      createdAt: new Date(NOW),
      updatedAt: new Date(NOW),
    });
    const repository = createFirestoreCohortRepository(fixture.db);
    await expect(repository.getCohort(COHORT_ID)).resolves.toMatchObject({
      createdAt: NOW,
      updatedAt: NOW,
    });
    await expect(
      repository.getCohort("cohort:date-value"),
    ).resolves.toMatchObject({
      id: "cohort:date-value",
      createdAt: NOW,
      updatedAt: NOW,
    });

    fixture.seed("cohortsV2/cohort:broken", {
      schemaVersion: 1,
      id: "cohort:broken",
      name: "Missing required fields",
    });
    await expect(repository.getCohort("cohort:broken")).rejects.toMatchObject({
      code: "invalid-record",
    });
    await expect(repository.getCohort("cohort:missing")).resolves.toBeNull();
    await expect(
      repository.createCohort(createInput({ id: " " }), {
        actorSubjectId: CONVENER,
        reason: "Invalid id",
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: "invariant-violation" });
    await expect(
      repository.createCohort(createInput({ id: "cohort:bad-time" }), {
        actorSubjectId: CONVENER,
        reason: "Invalid timestamp",
        now: "not-a-timestamp",
      }),
    ).rejects.toMatchObject({ code: "invariant-violation" });
    await expect(
      repository.createCohort(createInput({ id: "cohort:date" }), {
        actorSubjectId: CONVENER,
        reason: "Date timestamp",
        now: new Date(NOW),
      }),
    ).resolves.toMatchObject({ id: "cohort:date", createdAt: NOW });
    await expect(
      repository.createCohort(createInput({ id: "cohort:clock" }), {
        actorSubjectId: CONVENER,
        reason: "Clock timestamp",
      }),
    ).resolves.toMatchObject({ id: "cohort:clock" });
  });

  it("keeps participant and grant authority synchronized across updates and leaving", async () => {
    const fixture = createFirestoreFixture();
    const repository = createFirestoreCohortRepository(fixture.db);
    await repository.createCohort(createInput(), {
      actorSubjectId: CONVENER,
      reason: "Create Cohort",
      now: NOW,
    });

    await expect(
      repository.createParticipant(
        "cohort:missing",
        {
          schemaVersion: 1,
          subjectId: "person:missing",
          role: "participant",
          notificationPermission: "updates",
          publicDisplay: { enabled: false, name: null },
        },
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toBeInstanceOf(CohortNotFoundError);
    await expect(
      repository.createParticipant(
        COHORT_ID,
        {
          id: "participant:alternate",
          schemaVersion: 1,
          subjectId: CONVENER,
          role: "convener",
          notificationPermission: "updates",
          publicDisplay: { enabled: false, name: null },
        },
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "already-exists" });
    await expect(
      repository.updateParticipant(
        "cohort:missing",
        "participant:missing",
        { schemaVersion: 1, expectedRevision: 1, status: "left" },
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toBeInstanceOf(CohortNotFoundError);

    const second = await repository.createParticipant(
      COHORT_ID,
      {
        schemaVersion: 1,
        subjectId: "person:second",
        role: "participant",
        notificationPermission: "updates",
        publicDisplay: { enabled: false, name: null },
      },
      context({ expectedRevision: 1, now: LATER }),
    );
    expect(second.revision).toBe(1);
    expect(second.id).toMatch(/^participant-/u);
    await expect(
      repository.createParticipant(
        COHORT_ID,
        {
          schemaVersion: 1,
          subjectId: "person:second",
          role: "participant",
          notificationPermission: "updates",
          publicDisplay: { enabled: false, name: null },
        },
        context({ expectedRevision: 2, now: LATER }),
      ),
    ).resolves.toEqual(second);
    await expect(
      repository.createParticipant(
        COHORT_ID,
        {
          schemaVersion: 1,
          subjectId: "person:second",
          role: "participant",
          notificationPermission: "updates",
          publicDisplay: { enabled: false, name: null },
        },
        context({ expectedRevision: 2, now: LATER }),
      ),
    ).resolves.toEqual(second);

    const facilitator = await repository.updateParticipant(
      COHORT_ID,
      second.id,
      {
        schemaVersion: 1,
        expectedRevision: 1,
        role: "facilitator",
        notificationPermission: "all",
      },
      context({ expectedRevision: 2, now: LATER }),
    );
    expect(facilitator).toMatchObject({
      role: "facilitator",
      notificationPermission: "all",
      revision: 2,
    });
    await expect(
      repository.getGrantForSubject(COHORT_ID, "person:second"),
    ).resolves.toMatchObject({ role: "facilitator", revision: 2 });

    await expect(
      repository.updateParticipant(
        COHORT_ID,
        second.id,
        {
          schemaVersion: 1,
          expectedRevision: 2,
          status: "invited",
        },
        context({ expectedRevision: 3, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "invalid-participant-state" });

    const left = await repository.leaveParticipant(
      COHORT_ID,
      second.id,
      context({
        actorSubjectId: "person:second",
        expectedRevision: 3,
        now: LATER,
      }),
    );
    expect(left).toMatchObject({ status: "left", leftAt: LATER, revision: 3 });
    await expect(
      repository.getGrantForSubject(COHORT_ID, "person:second"),
    ).resolves.toBeNull();
    await expect(
      repository.leaveParticipant(
        COHORT_ID,
        second.id,
        context({
          actorSubjectId: "person:second",
          expectedRevision: 4,
          now: LATER,
        }),
      ),
    ).resolves.toMatchObject({ status: "left", revision: 4 });

    await expect(
      repository.leaveParticipant(
        COHORT_ID,
        "participant-does-not-exist",
        context({
          actorSubjectId: "person:someone",
          expectedRevision: 5,
          now: LATER,
        }),
      ),
    ).rejects.toBeInstanceOf(CohortRepositoryError);
    await expect(
      repository.updateParticipant(
        COHORT_ID,
        second.id,
        { schemaVersion: 1, expectedRevision: 3, status: "removed" },
        context({ expectedRevision: 5, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "invalid-participant-state" });

    const third = await repository.createParticipant(
      COHORT_ID,
      {
        schemaVersion: 1,
        subjectId: "person:third-convener",
        role: "convener",
        notificationPermission: "updates",
        publicDisplay: { enabled: false, name: null },
      },
      context({ expectedRevision: 5, now: LATER }),
    );
    await expect(
      repository.leaveParticipant(
        COHORT_ID,
        third.id,
        context({
          actorSubjectId: "person:someone-else",
          expectedRevision: 6,
          now: LATER,
        }),
      ),
    ).rejects.toMatchObject({ code: "not-found" });
    await expect(
      repository.leaveParticipant(
        COHORT_ID,
        "participant-" + "0".repeat(32),
        context({ actorSubjectId: CONVENER, expectedRevision: 6, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "not-found" });

    const originalConvener = await repository.leaveParticipant(
      COHORT_ID,
      (await repository.getParticipantForSubject(COHORT_ID, CONVENER))?.id ??
        "",
      context({ actorSubjectId: CONVENER, expectedRevision: 6, now: LATER }),
    );
    expect(originalConvener.status).toBe("left");
    await expect(
      repository.getGrant(
        COHORT_ID,
        originalConvener.id.replace("participant-", "grant-"),
      ),
    ).resolves.toMatchObject({
      status: "revoked",
    });

    const shared = await repository.createParticipant(
      COHORT_ID,
      {
        id: "participant:shared",
        schemaVersion: 1,
        subjectId: "person:shared",
        role: "participant",
        notificationPermission: "updates",
        publicDisplay: { enabled: false, name: null },
      },
      context({ expectedRevision: 7, now: LATER }),
    );
    await expect(
      repository.createParticipant(
        COHORT_ID,
        {
          id: shared.id,
          schemaVersion: 1,
          subjectId: "person:another-shared",
          role: "participant",
          notificationPermission: "updates",
          publicDisplay: { enabled: false, name: null },
        },
        context({ expectedRevision: 8, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "already-exists" });
    await expect(
      repository.createParticipant(
        COHORT_ID,
        {
          id: "participant:other",
          schemaVersion: 1,
          subjectId: "person:third-convener",
          role: "convener",
          notificationPermission: "updates",
          publicDisplay: { enabled: false, name: null },
        },
        context({ expectedRevision: 8, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "already-exists" });

    expect(fixture.created.length).toBeGreaterThan(0);
    expect(fixture.updated.length).toBeGreaterThan(0);
  });

  it("accepts and revokes invitations atomically with participant and grant creation", async () => {
    const fixture = createFirestoreFixture();
    const repository = createFirestoreCohortRepository(fixture.db);
    await repository.createCohort(createInput(), {
      actorSubjectId: CONVENER,
      reason: "Create Cohort",
      now: NOW,
    });

    const invitation = await repository.createInvitation(
      COHORT_ID,
      {
        tokenHash: "a".repeat(64),
        invitedAddress: "  invited@example.com ",
        intendedRole: "participant",
        expiresAt: "2026-10-01T12:00:00.000Z",
      },
      context({ expectedRevision: 1, now: NOW }),
    );
    expect(invitation).toMatchObject({
      invitedAddress: "invited@example.com",
      status: "pending",
      inviterSubjectId: CONVENER,
    });
    await expect(
      repository.getInvitation(COHORT_ID, invitation.id),
    ).resolves.toEqual(invitation);
    await expect(repository.listInvitations(COHORT_ID)).resolves.toEqual([
      invitation,
    ]);

    await expect(
      repository.acceptInvitation(
        COHORT_ID,
        invitation.id,
        {
          tokenHash: "b".repeat(64),
          address: "invited@example.com",
          subjectId: "person:invited",
        },
        context({ expectedRevision: 2, now: NOW }),
      ),
    ).rejects.toMatchObject({ code: "invalid-invitation" });

    const accepted = await repository.acceptInvitation(
      COHORT_ID,
      invitation.id,
      {
        tokenHash: "a".repeat(64),
        address: " INVITED@example.com ",
        subjectId: "person:invited",
      },
      context({ expectedRevision: 2, now: LATER, requestId: "accept-one" }),
    );
    expect(accepted).toMatchObject({
      invitation: {
        status: "accepted",
        acceptedSubjectId: "person:invited",
        acceptedAt: LATER,
      },
      participant: { subjectId: "person:invited", role: "participant" },
      grant: { subjectId: "person:invited", role: "participant" },
      cohort: { revision: 3 },
    });
    await expect(
      repository.getParticipantForSubject(COHORT_ID, "person:invited"),
    ).resolves.toMatchObject({ subjectId: "person:invited" });

    await expect(
      repository.acceptInvitation(
        COHORT_ID,
        invitation.id,
        {
          tokenHash: "a".repeat(64),
          subjectId: "person:another",
        },
        context({ expectedRevision: 3, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "invalid-invitation" });
    await expect(
      repository.revokeInvitation(
        COHORT_ID,
        invitation.id,
        context({ expectedRevision: 3, now: LATER }),
      ),
    ).resolves.toMatchObject({ status: "accepted" });

    const pending = await repository.createInvitation(
      COHORT_ID,
      {
        tokenHash: "c".repeat(64),
        invitedAddress: "pending@example.com",
        intendedRole: "facilitator",
        expiresAt: "2026-10-01T12:00:00.000Z",
      },
      context({ expectedRevision: 3, now: LATER }),
    );
    const revoked = await repository.revokeInvitation(
      COHORT_ID,
      pending.id,
      context({ expectedRevision: 4, now: LATER }),
    );
    expect(revoked).toMatchObject({ status: "revoked", revokedAt: LATER });
    await expect(
      repository.revokeInvitation(
        COHORT_ID,
        pending.id,
        context({ expectedRevision: 5, now: LATER }),
      ),
    ).resolves.toEqual(revoked);
  });

  it("tracks meeting status and the earliest next meeting", async () => {
    const fixture = createFirestoreFixture();
    const repository = createFirestoreCohortRepository(fixture.db);
    await repository.createCohort(createInput(), {
      actorSubjectId: CONVENER,
      reason: "Create Cohort",
      now: NOW,
    });

    const meeting = await repository.createMeeting(
      COHORT_ID,
      {
        id: "meeting:one",
        schemaVersion: 1,
        title: "Working session",
        startsAt: "2026-09-10T16:00:00.000Z",
        endsAt: "2026-09-10T17:00:00.000Z",
        provider: "external",
        meetingUrl: "https://meet.example/one",
      },
      context({ expectedRevision: 1, now: NOW }),
    );
    expect(meeting).toMatchObject({
      id: "meeting:one",
      status: "scheduled",
      createdBySubjectId: CONVENER,
    });
    await expect(repository.getMeeting(COHORT_ID, meeting.id)).resolves.toEqual(
      meeting,
    );
    await expect(repository.listMeetings(COHORT_ID)).resolves.toEqual([
      meeting,
    ]);
    await expect(
      repository.createMeeting(
        COHORT_ID,
        { ...meeting, id: meeting.id },
        context({ expectedRevision: 2, now: LATER }),
      ),
    ).resolves.toEqual(meeting);

    const earlier = await repository.createMeeting(
      COHORT_ID,
      {
        id: "meeting:earlier",
        schemaVersion: 1,
        title: "Earlier session",
        startsAt: "2026-09-08T16:00:00.000Z",
        endsAt: "2026-09-08T17:00:00.000Z",
        provider: "livekit",
        meetingUrl: null,
      },
      context({ expectedRevision: 2, now: LATER }),
    );
    expect(earlier.provider).toBe("livekit");
    await expect(repository.getCohort(COHORT_ID)).resolves.toMatchObject({
      revision: 3,
      nextMeeting: {
        startsAt: "2026-09-08T16:00:00.000Z",
      },
    });

    const completed = await repository.updateMeetingStatus(
      COHORT_ID,
      meeting.id,
      "completed",
      context({ expectedRevision: 3, now: LATER }),
    );
    expect(completed).toMatchObject({ status: "completed", revision: 2 });
    await expect(
      repository.updateMeetingStatus(
        COHORT_ID,
        "meeting:missing",
        "cancelled",
        context({ expectedRevision: 4, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "not-found" });
    await expect(
      repository.createMeeting(
        COHORT_ID,
        {
          schemaVersion: 1,
          title: "Invalid external meeting",
          startsAt: "2026-09-20T16:00:00.000Z",
          endsAt: "2026-09-20T17:00:00.000Z",
          provider: "external",
          meetingUrl: null,
        },
        context({ expectedRevision: 4, now: LATER }),
      ),
    ).rejects.toThrow();
  });

  it("persists Space requests, accepts only valid transitions, and records revisions", async () => {
    const fixture = createFirestoreFixture();
    const repository = createFirestoreCohortRepository(fixture.db);
    await repository.createCohort(createInput(), {
      actorSubjectId: CONVENER,
      reason: "Create Cohort",
      now: NOW,
    });

    const request = await repository.createSpaceRequest(
      COHORT_ID,
      {
        schemaVersion: 1,
        spaceId: "space:469",
        requestedWindow: {
          startsAt: "2026-10-01T16:00:00.000Z",
          endsAt: "2026-10-01T19:00:00.000Z",
        },
        approximateGroupSize: 8,
        requiredAccessOrEquipment: ["desks", "accessible entrance"],
        purposeSummary: "Continue working together.",
        contact: { name: "Convener", address: "convener@example.com" },
        expiresAt: null,
      },
      context({ expectedRevision: 1, now: NOW }),
    );
    expect(request).toMatchObject({
      state: "pending",
      createdBySubjectId: CONVENER,
      operatorResponse: null,
    });
    await expect(
      repository.getSpaceRequest(COHORT_ID, request.id),
    ).resolves.toEqual(request);
    await expect(repository.listSpaceRequests(COHORT_ID)).resolves.toEqual([
      request,
    ]);

    const accepted = await repository.respondToSpaceRequest(
      COHORT_ID,
      request.id,
      {
        state: "accepted",
        message: "Welcome.",
        conditions: ["Keep the room clear."],
      },
      context({ expectedRevision: 2, now: LATER }),
    );
    expect(accepted).toMatchObject({
      state: "accepted",
      operatorResponse: {
        respondedBySubjectId: CONVENER,
        message: "Welcome.",
      },
      revision: 2,
    });
    await expect(repository.getCohort(COHORT_ID)).resolves.toMatchObject({
      revision: 3,
      acceptedSpaceIds: ["space:469"],
    });

    const cancelled = await repository.cancelSpaceRequest(
      COHORT_ID,
      request.id,
      context({ expectedRevision: 3, now: LATER }),
    );
    expect(cancelled).toMatchObject({ state: "cancelled", revision: 3 });
    await expect(
      repository.respondToSpaceRequest(
        COHORT_ID,
        request.id,
        { state: "declined", message: null, conditions: [] },
        context({ expectedRevision: 4, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "invalid-space-request-transition" });
    await expect(
      repository.cancelSpaceRequest(
        COHORT_ID,
        "space-request:missing",
        context({ expectedRevision: 4, now: LATER }),
      ),
    ).rejects.toMatchObject({ code: "not-found" });
    await expect(
      repository.cancelSpaceRequest(
        "cohort:missing",
        request.id,
        context({ expectedRevision: 1, now: LATER }),
      ),
    ).rejects.toBeInstanceOf(CohortNotFoundError);

    const revisions = await repository.listRevisions(COHORT_ID);
    expect(revisions.map(({ aggregateRevision }) => aggregateRevision)).toEqual(
      [1, 2, 3, 4],
    );
    expect(
      revisions.every(({ aggregateId }) => aggregateId === COHORT_ID),
    ).toBe(true);
    expect(
      fixture.values.has(
        `cohortsV2/${COHORT_ID}/${COHORT_SPACE_REQUESTS_COLLECTION}/${request.id}`,
      ),
    ).toBe(true);
  });
});
