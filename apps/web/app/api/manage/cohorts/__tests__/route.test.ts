// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates management authentication and Cohort repository/capability boundaries while exercising handler authorization and mapping.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createCohortSpy,
  listCohortsSpy,
  listGrantsSpy,
  repository,
  verifySubjectSpy,
} = vi.hoisted(() => {
  const repository = {
    listCohorts: vi.fn(),
    listGrants: vi.fn(),
    listMeetings: vi.fn().mockResolvedValue([]),
  };
  return {
    createCohortSpy: vi.fn(),
    listCohortsSpy: repository.listCohorts,
    listGrantsSpy: repository.listGrants,
    repository,
    verifySubjectSpy: vi.fn(),
  };
});

vi.mock("@/lib/http/networkAuth", () => ({
  verifyNetworkSubject: verifySubjectSpy,
}));

vi.mock("@/cohorts/repository", () => ({
  createFirestoreCohortRepository: vi.fn(() => repository),
  nextScheduledMeeting: vi.fn(() => null),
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
  createCohort: createCohortSpy,
}));

const { enforceSpy } = vi.hoisted(() => ({ enforceSpy: vi.fn() }));
vi.mock("@/lib/http/rateLimit", () => ({ enforce: enforceSpy }));

import { POST as requestCohortSpace } from "../[cohortId]/space-requests/route";
import { GET, POST } from "../route";

const subject = {
  uid: "subject-1",
  email: "person@example.com",
  emailVerified: true,
};

function request(body?: unknown): Request {
  return new Request("http://localhost/api/manage/cohorts", {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined
        ? { Authorization: "Bearer token" }
        : {
            Authorization: "Bearer token",
            "content-type": "application/json",
          },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

describe("/api/manage/cohorts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceSpy.mockResolvedValue(null);
    verifySubjectSpy.mockResolvedValue(subject);
    listCohortsSpy.mockResolvedValue([]);
    listGrantsSpy.mockResolvedValue([]);
    createCohortSpy.mockResolvedValue({
      schemaVersion: 1,
      id: "cohort-1",
      slug: null,
      name: "A Cohort",
      lifecycle: "forming",
      visibility: "private",
      convenerOrganizationId: null,
      purpose: null,
      cadence: null,
      nextMeeting: null,
      acceptedSpaceIds: [],
      createdAt: "2026-09-02T00:00:00.000Z",
      updatedAt: "2026-09-02T00:00:00.000Z",
      revision: 1,
    });
  });

  it("requires a network subject before reading private Cohorts", async () => {
    verifySubjectSpy.mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(listCohortsSpy).not.toHaveBeenCalled();
  });

  it("lists only Cohorts with a current subject grant", async () => {
    listCohortsSpy.mockResolvedValue([
      {
        id: "cohort-visible",
        createdAt: "2026-09-01T00:00:00.000Z",
        updatedAt: "2026-09-01T00:00:00.000Z",
        revision: 1,
      },
      {
        id: "cohort-hidden",
        createdAt: "2026-09-01T00:00:00.000Z",
        updatedAt: "2026-09-01T00:00:00.000Z",
        revision: 1,
      },
    ]);
    listGrantsSpy.mockImplementation(async (cohortId: string) =>
      cohortId === "cohort-visible"
        ? [
            {
              subjectId: subject.uid,
              status: "active",
              effectiveAt: "2026-01-01T00:00:00.000Z",
              expiresAt: null,
              role: "convener",
              scope: [
                "read-private",
                "read-roster",
                "manage-participants",
                "manage-invitations",
                "manage-meetings",
                "request-space",
                "cancel-space-request",
                "close",
                "export-full",
                "manage-own-participation",
                "leave",
                "export-own",
              ],
            },
          ]
        : [],
    );

    const response = await GET(request());
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.data).toHaveLength(1);
    expect(payload.data[0].cohort.id).toBe("cohort-visible");
    expect(payload.data[0].role).toBe("convener");
  });

  it("refuses to create a Cohort for an unverified email", async () => {
    verifySubjectSpy.mockResolvedValue({ ...subject, emailVerified: false });

    const response = await POST(request({ schemaVersion: 1, name: "Spam" }));

    expect(response.status).toBe(403);
    expect(createCohortSpy).not.toHaveBeenCalled();
  });

  it("refuses a Cohort Space request for an unverified email", async () => {
    verifySubjectSpy.mockResolvedValue({ ...subject, emailVerified: false });

    const response = await requestCohortSpace(
      request({ schemaVersion: 1, spaceId: "space-1" }),
      { params: Promise.resolve({ cohortId: "cohort-1" }) },
    );

    expect(response.status).toBe(403);
  });

  it("spends the write and daily creation budgets before creating", async () => {
    enforceSpy
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        Response.json({ code: "RATE_LIMITED" }, { status: 429 }),
      );

    const response = await POST(
      request({ schemaVersion: 1, name: "A Cohort" }),
    );

    expect(response.status).toBe(429);
    expect(enforceSpy.mock.calls).toEqual([
      ["api.write", "subject-1"],
      ["api.cohort-create", "subject-1"],
    ]);
    expect(createCohortSpy).not.toHaveBeenCalled();
  });

  it("creates a private Cohort using the authenticated subject, without Builder fields", async () => {
    const response = await POST(
      request({
        schemaVersion: 1,
        name: "A Cohort",
        slug: null,
        visibility: "private",
        convenerOrganizationId: null,
        purpose: null,
        cadence: null,
      }),
    );

    expect(response.status).toBe(201);
    expect(createCohortSpy).toHaveBeenCalledWith(
      { repository, subjectId: subject.uid },
      expect.objectContaining({ name: "A Cohort", visibility: "private" }),
    );
    const payload = await response.json();
    expect(payload.data.id).toBe("cohort-1");
  });

  it("ignores client attempts to publish, attach an Organization, or choose the id", async () => {
    await POST(
      request({
        schemaVersion: 1,
        id: "attacker-chosen-id",
        name: "Private despite input",
        slug: "shadowed-slug",
        visibility: "public-summary",
        convenerOrganizationId: "organization-other",
        purpose: null,
        cadence: null,
      }),
    );

    expect(createCohortSpy).toHaveBeenCalledWith(
      { repository, subjectId: subject.uid },
      expect.objectContaining({
        slug: null,
        visibility: "private",
        convenerOrganizationId: null,
      }),
    );
    expect(createCohortSpy.mock.calls[0]?.[1]).not.toHaveProperty("id");
  });
});
