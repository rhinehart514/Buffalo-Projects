// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates management authentication and Cohort persistence while exercising participant mutation authorization.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifySubjectSpy } = vi.hoisted(() => ({
  verifySubjectSpy: vi.fn(),
}));

vi.mock("@/lib/http/networkAuth", () => ({
  verifyNetworkSubject: verifySubjectSpy,
}));

vi.mock("@/cohorts/repository", () => ({
  createFirestoreCohortRepository: vi.fn(() => ({})),
  CohortRepositoryError: class CohortRepositoryError extends Error {},
}));

import { POST } from "../route";

function request(): Request {
  return new Request(
    "http://localhost/api/manage/cohorts/cohort-1/participants",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer token",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        schemaVersion: 1,
        subjectId: "someone-else",
        role: "participant",
      }),
    },
  );
}

describe("POST Cohort participant", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifySubjectSpy.mockResolvedValue({
      uid: "convener-1",
      email: "convener@example.com",
      emailVerified: true,
    });
  });

  it("rejects direct membership creation even for an authenticated manager", async () => {
    const response = await POST(request(), {
      params: Promise.resolve({ cohortId: "cohort-1" }),
    });
    const payload = await response.json();

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect(payload.error).toMatch(/accepted invitation/i);
  });

  it("authenticates before returning the membership rule", async () => {
    verifySubjectSpy.mockResolvedValue(null);

    const response = await POST(request(), {
      params: Promise.resolve({ cohortId: "cohort-1" }),
    });

    expect(response.status).toBe(401);
  });
});
