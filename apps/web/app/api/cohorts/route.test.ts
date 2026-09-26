import { afterEach, describe, expect, it } from "vitest";

import { handlePublicCohorts } from "./handler";
import { GET } from "./route";

import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
});

describe("GET /api/cohorts", () => {
  it("reads the deployed route from Firestore and excludes private cohorts", async () => {
    const fixture = createFirestoreFixture();
    for (const visibility of ["public-summary", "private"] as const) {
      fixture.seed(`cohortsV2/${visibility}`, {
        schemaVersion: 1,
        id: visibility,
        slug: visibility,
        name: `${visibility} room`,
        lifecycle: "active",
        visibility,
        convenerOrganizationId: null,
        purpose: "Build together",
        cadence: null,
        nextMeeting: null,
        acceptedSpaceIds: [],
        createdAt: "2026-09-25T12:00:00.000Z",
        updatedAt: "2026-09-25T12:00:00.000Z",
        revision: 1,
      });
    }
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: fixture.db.collection.bind(fixture.db),
    });

    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.data).toEqual([
      expect.objectContaining({
        id: "public-summary",
        visibility: "public-summary",
        name: "public-summary room",
      }),
    ]);
    expect(JSON.stringify(body)).not.toContain("private room");
  });

  it("returns only public Cohort summaries from an empty repository", async () => {
    const response = await handlePublicCohorts(async () => []);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, data: [] });
  });

  it("reports repository failures without claiming the feed is empty", async () => {
    const response = await handlePublicCohorts(async () => {
      throw new Error("repository unavailable");
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Cohorts are unavailable" });
  });
});
