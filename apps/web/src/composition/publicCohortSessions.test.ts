import { describe, expect, it } from "vitest";

import { listPublishedCohortSessions } from "./publicCohortSessions";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = "2026-09-25T12:00:00.000Z";

function seedCohort(
  fixture: ReturnType<typeof createFirestoreFixture>,
  id: string,
  visibility: "private" | "public-summary",
) {
  fixture.seed(`cohortsV2/${id}`, {
    schemaVersion: 1,
    id,
    slug: id,
    name: `${id} room`,
    lifecycle: "active",
    visibility,
    convenerOrganizationId: null,
    purpose: "Build together",
    cadence: null,
    nextMeeting: null,
    acceptedSpaceIds: [],
    createdAt: now,
    updatedAt: now,
    revision: 1,
  });
}

function seedSession(
  fixture: ReturnType<typeof createFirestoreFixture>,
  cohortId: string,
  meetingId: string,
  endsAt: string,
  spaceId: string | null = null,
  startsAt = "2026-10-13T22:00:00.000Z",
) {
  fixture.seed(`cohortsV2/${cohortId}/meetings/${meetingId}`, {
    schemaVersion: 1,
    id: meetingId,
    cohortId,
    title: "Build night",
    startsAt,
    endsAt,
    provider: "external",
    meetingUrl: "https://private.example/video",
    status: "scheduled",
    createdBySubjectId: "host",
    createdAt: now,
    updatedAt: now,
    revision: 1,
  });
  fixture.seed(`cohortsV2/${cohortId}/sessionPublications/${meetingId}`, {
    meetingId,
    description: "Community builders",
    registrationUrl: "https://register.example/session",
    spaceId,
    spaceRequestId: spaceId ? "request-1" : null,
  });
}

describe("published Cohort sessions", () => {
  it("publishes only upcoming sessions of public cohorts without private meeting details", async () => {
    const fixture = createFirestoreFixture();
    seedCohort(fixture, "public-room", "public-summary");
    seedCohort(fixture, "private-room", "private");
    seedSession(fixture, "public-room", "future", "2026-10-13T23:30:00.000Z");
    seedSession(fixture, "private-room", "hidden", "2026-10-13T23:30:00.000Z");

    const sessions = await listPublishedCohortSessions(fixture.db, () =>
      Date.parse(now),
    );

    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      id: "cohort-session:public-room:future",
      host: "public-room room",
      audience: "Community builders",
      sourceUrl: "https://register.example/session",
      timing: {
        startDate: "2026-10-13",
        endDate: "2026-10-13",
        startMinutes: 18 * 60,
        endMinutes: 19 * 60 + 30,
      },
    });
    expect(JSON.stringify(sessions)).not.toContain("private.example");
  });

  it("omits expired meetings and Space publications without an accepted request", async () => {
    const fixture = createFirestoreFixture();
    seedCohort(fixture, "public-room", "public-summary");
    seedSession(
      fixture,
      "public-room",
      "expired",
      "2026-09-24T23:30:00.000Z",
      null,
      "2026-09-24T22:00:00.000Z",
    );
    seedSession(
      fixture,
      "public-room",
      "unapproved-space",
      "2026-10-13T23:30:00.000Z",
      "space-1",
    );

    const sessions = await listPublishedCohortSessions(
      fixture.db,
      () => Date.parse(now),
      async () => null,
    );

    expect(sessions).toEqual([]);
  });
});
