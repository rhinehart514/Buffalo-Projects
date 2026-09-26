import { afterEach, describe, expect, it } from "vitest";

import { handlePublicCohortSessions } from "./handler";
import { GET } from "./route";

import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
});

describe("GET /api/cohorts/sessions", () => {
  it("publishes an upcoming session through the deployed route without its private meeting link", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("cohortsV2/public-room", {
      schemaVersion: 1,
      id: "public-room",
      slug: "public-room",
      name: "Public room",
      lifecycle: "active",
      visibility: "public-summary",
      convenerOrganizationId: null,
      purpose: "Build together",
      cadence: null,
      nextMeeting: null,
      acceptedSpaceIds: [],
      createdAt: "2026-09-25T12:00:00.000Z",
      updatedAt: "2026-09-25T12:00:00.000Z",
      revision: 1,
    });
    fixture.seed("cohortsV2/public-room/meetings/future", {
      schemaVersion: 1,
      id: "future",
      cohortId: "public-room",
      title: "Build night",
      startsAt: "2099-10-13T22:00:00.000Z",
      endsAt: "2099-10-13T23:30:00.000Z",
      provider: "external",
      meetingUrl: "https://private.example/video",
      status: "scheduled",
      createdBySubjectId: "host",
      createdAt: "2026-09-25T12:00:00.000Z",
      updatedAt: "2026-09-25T12:00:00.000Z",
      revision: 1,
    });
    fixture.seed("cohortsV2/public-room/sessionPublications/future", {
      meetingId: "future",
      description: "Community builders",
      registrationUrl: "https://register.example/session",
      spaceId: null,
      spaceRequestId: null,
    });
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: fixture.db.collection.bind(fixture.db),
    });

    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data).toEqual([
      expect.objectContaining({
        id: "cohort-session:public-room:future",
        sourceUrl: "https://register.example/session",
        audience: "Community builders",
      }),
    ]);
    expect(JSON.stringify(body)).not.toContain("private.example");
  });

  it("returns an empty public feed when no session is published", async () => {
    const response = await handlePublicCohortSessions(async () => []);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [] });
  });

  it("reports publication failures without claiming the feed is empty", async () => {
    const response = await handlePublicCohortSessions(async () => {
      throw new Error("publication unavailable");
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Sessions are unavailable",
    });
  });
});
