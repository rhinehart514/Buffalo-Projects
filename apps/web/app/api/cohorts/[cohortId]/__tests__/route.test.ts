// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates Cohort repository and capability-owner boundaries while exercising the public handler projection.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getPublicSpy, repository } = vi.hoisted(() => ({
  getPublicSpy: vi.fn(),
  repository: {},
}));

vi.mock("@/cohorts/repository", () => ({
  createFirestoreCohortRepository: vi.fn(() => repository),
}));

vi.mock("@/cohorts/capabilities", () => ({
  getPublicCohortProjection: getPublicSpy,
}));

import { GET } from "../route";

describe("GET /api/cohorts/[cohortId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getPublicSpy.mockResolvedValue(null);
  });

  it("does not turn a private Cohort into a public resource", async () => {
    const response = await GET(
      new Request("http://localhost/api/cohorts/private"),
      {
        params: Promise.resolve({ cohortId: "private" }),
      },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      ok: false,
      error: "Cohort is unavailable",
    });
  });

  it("returns only the authored public summary projection", async () => {
    getPublicSpy.mockResolvedValue({
      schemaVersion: 1,
      projectionVersion: "1.0.0",
      kind: "cohort-public-summary",
      generatedAt: "2026-09-02T00:00:00.000Z",
      id: "cohort-public",
      slug: "public-room",
      name: "Public room",
      lifecycle: "active",
      visibility: "public-summary",
      convenerOrganizationId: null,
      purpose: "A public orientation",
      cadence: "Monthly",
      nextMeeting: null,
      acceptedSpaceIds: [],
    });

    const response = await GET(
      new Request("http://localhost/api/cohorts/public-room"),
      {
        params: Promise.resolve({ cohortId: "public-room" }),
      },
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.kind).toBe("cohort-public-summary");
    expect(payload.data.meetings).toBeUndefined();
    expect(payload.data.participants).toBeUndefined();
    expect(getPublicSpy).toHaveBeenCalledWith(repository, "public-room");
  });
});
