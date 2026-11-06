// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates network authentication and Cohort repository/capability boundaries while exercising invitation acceptance mapping.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { acceptInvitationSpy, cohort, repository, verifySubjectSpy } =
  vi.hoisted(() => ({
    acceptInvitationSpy: vi.fn(),
    cohort: { id: "cohort-1", revision: 4 },
    repository: { getCohort: vi.fn() },
    verifySubjectSpy: vi.fn(),
  }));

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

vi.mock("@/cohorts/capabilities", () => ({
  CohortCapabilityError: class CohortCapabilityError extends Error {
    code = "unavailable";
  },
  acceptInvitation: acceptInvitationSpy,
}));

import { POST } from "../route";

function request(body: unknown): Request {
  return new Request(
    "http://localhost/api/cohorts/cohort-1/invitations/invitation-1/accept",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer token",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
}

describe("POST Cohort invitation acceptance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifySubjectSpy.mockResolvedValue({
      uid: "subject-1",
      email: "person@example.com",
      emailVerified: true,
    });
    repository.getCohort.mockResolvedValue(cohort);
    acceptInvitationSpy.mockResolvedValue({
      cohort,
      participant: {
        id: "participant-1",
        role: "participant",
        status: "active",
      },
    });
  });

  it("binds acceptance to the authenticated email instead of a caller-supplied address", async () => {
    const response = await POST(
      request({
        token: "one-time-token",
        address: "attacker@example.com",
        requestId: "accept-1",
      }),
      {
        params: Promise.resolve({
          cohortId: "cohort-1",
          invitationId: "invitation-1",
        }),
      },
    );
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data).toEqual({
      cohortId: "cohort-1",
      participantId: "participant-1",
      role: "participant",
      status: "active",
    });
    expect(acceptInvitationSpy).toHaveBeenCalledWith(
      {
        repository,
        subjectId: "subject-1",
        expectedRevision: 4,
        requestId: "accept-1",
      },
      "cohort-1",
      "invitation-1",
      { token: "one-time-token", address: "person@example.com" },
    );
  });

  it("requires authentication even when a valid-looking invitation token is supplied", async () => {
    verifySubjectSpy.mockResolvedValue(null);

    const response = await POST(request({ token: "one-time-token" }), {
      params: Promise.resolve({
        cohortId: "cohort-1",
        invitationId: "invitation-1",
      }),
    });

    expect(response.status).toBe(401);
    expect(repository.getCohort).not.toHaveBeenCalled();
    expect(acceptInvitationSpy).not.toHaveBeenCalled();
  });

  it("does not bind an invitation to an unverified email claim", async () => {
    verifySubjectSpy.mockResolvedValue({
      uid: "subject-1",
      email: "person@example.com",
      emailVerified: false,
    });

    const response = await POST(request({ token: "one-time-token" }), {
      params: Promise.resolve({
        cohortId: "cohort-1",
        invitationId: "invitation-1",
      }),
    });

    expect(response.status).toBe(400);
    expect(acceptInvitationSpy).not.toHaveBeenCalled();
  });
});
