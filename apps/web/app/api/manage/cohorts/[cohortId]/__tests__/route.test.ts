// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates management authentication and Cohort repository/capability boundaries while exercising the resource handler.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { CapabilityError, getPrivateCohortSpy, repository, verifySubjectSpy } =
  vi.hoisted(() => {
    class MockCapabilityError extends Error {
      code: "unavailable" | "forbidden" = "unavailable";
    }
    return {
      CapabilityError: MockCapabilityError,
      getPrivateCohortSpy: vi.fn(),
      repository: {},
      verifySubjectSpy: vi.fn(),
    };
  });

vi.mock("@/lib/http/networkAuth", () => ({
  verifyNetworkSubject: verifySubjectSpy,
}));

vi.mock("@/cohorts/repository", () => ({
  createFirestoreCohortRepository: vi.fn(() => repository),
  CohortRepositoryError: class CohortRepositoryError extends Error {
    code = "invariant-violation";
    expectedRevision = null;
    actualRevision = null;
  },
}));

vi.mock("@/cohorts/errors", () => ({ CohortCapabilityError: CapabilityError }));

vi.mock("@/cohorts/capabilities", () => ({
  getPrivateCohort: getPrivateCohortSpy,
}));

import { GET, PATCH, DELETE } from "../route";

function request(): Request {
  return new Request("http://localhost/api/manage/cohorts/cohort-1", {
    headers: { Authorization: "Bearer token" },
  });
}

describe("GET /api/manage/cohorts/[cohortId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifySubjectSpy.mockResolvedValue({
      uid: "subject-1",
      email: "person@example.com",
      emailVerified: true,
    });
    getPrivateCohortSpy.mockResolvedValue({
      kind: "cohort-private",
      cohort: { id: "cohort-1", name: "Private room" },
      participants: [],
      meetings: [],
    });
  });

  it("does not disclose a private Cohort to an unauthenticated request", async () => {
    verifySubjectSpy.mockResolvedValue(null);

    const response = await GET(request(), {
      params: Promise.resolve({ cohortId: "cohort-1" }),
    });

    expect(response.status).toBe(401);
    expect(getPrivateCohortSpy).not.toHaveBeenCalled();
  });

  it("collapses missing and unauthorized capability errors to the same unavailable response", async () => {
    getPrivateCohortSpy.mockRejectedValue(new CapabilityError("unavailable"));

    const response = await GET(request(), {
      params: Promise.resolve({ cohortId: "cohort-1" }),
    });
    const payload = await response.json();

    expect(response.status).toBe(404);
    expect(payload).toEqual({ error: "Cohort is unavailable" });
  });

  it("returns the private projection only after subject verification", async () => {
    const response = await GET(request(), {
      params: Promise.resolve({ cohortId: "cohort-1" }),
    });
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data.kind).toBe("cohort-private");
    expect(getPrivateCohortSpy).toHaveBeenCalledWith(
      { repository, subjectId: "subject-1" },
      "cohort-1",
    );
  });
});

describe("Cohort mutation boundaries", () => {
  it("rejects anonymous mutations and invalid revision commands", async () => {
    verifySubjectSpy.mockResolvedValue(null);
    for (const handler of [PATCH, DELETE]) {
      expect(
        (
          await handler(request(), {
            params: Promise.resolve({ cohortId: "cohort-1" }),
          })
        ).status,
      ).toBe(401);
    }
    verifySubjectSpy.mockResolvedValue({
      uid: "subject-1",
      email: null,
      emailVerified: false,
    });
    for (const handler of [PATCH, DELETE]) {
      const response = await handler(
        new Request("https://example.org", { method: "POST", body: "{}" }),
        { params: Promise.resolve({ cohortId: "cohort-1" }) },
      );
      expect(response.status).toBe(400);
    }
  });
});
