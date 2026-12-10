import { describe, it, expect, vi, beforeEach } from "vitest";

const { BuilderIdentityError, changeBuilderHandle, clearBuilderPublication } =
  vi.hoisted(() => ({
    BuilderIdentityError: class BuilderIdentityError extends Error {
      constructor(
        readonly code: string,
        message: string,
      ) {
        super(message);
      }
    },
    changeBuilderHandle: vi.fn(),
    clearBuilderPublication: vi.fn(),
  }));

vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/builders/identity", () => ({
  BuilderIdentityError,
  changeBuilderHandle,
  clearBuilderPublication,
}));

vi.mock("@/builders/service", () => ({
  getBuilder: vi.fn(),
  createBuilder: vi.fn(),
  patchBuilder: vi.fn(),
  toClientSafeBuilder: vi.fn((builder: Record<string, unknown>) => {
    const {
      githubAccessToken: _githubAccessToken,
      apiKeyHash,
      linearAccessToken: _linearAccessToken,
      linearWebhookSecret: _linearWebhookSecret,
      googleCalendarRefreshToken: _googleCalendarRefreshToken,
      shareToken: _shareToken,
      ...safeBuilder
    } = builder;
    return { ...safeBuilder, hasApiKey: Boolean(apiKeyHash) };
  }),
}));

const { mockWhere, mockLimit, mockGet, mockDoc, mockSet, mockAppCollection } =
  vi.hoisted(() => {
    const mockWhere = vi.fn().mockReturnThis();
    const mockLimit = vi.fn().mockReturnThis();
    const mockGet = vi.fn().mockResolvedValue({ empty: true, docs: [] });
    const mockSet = vi.fn().mockResolvedValue(undefined);
    const mockDoc = vi.fn().mockReturnValue({ set: mockSet });
    const mockAppCollection = vi.fn().mockReturnValue({
      where: mockWhere,
      limit: mockLimit,
      get: mockGet,
      doc: mockDoc,
    });
    return {
      mockWhere,
      mockLimit,
      mockGet,
      mockDoc,
      mockSet,
      mockAppCollection,
    };
  });

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockAppCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

import { GET, POST, PUT } from "../route";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import {
  getBuilder,
  createBuilder,
  patchBuilder,
  toClientSafeBuilder,
} from "@/builders/service";

const mockUser = {
  uid: "user-1",
  email: "test@example.com",
  emailVerified: true,
  isAdmin: false,
};

function makeGetRequest(params = ""): Request {
  return new Request(`http://localhost/api/builder${params}`, {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/builder", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makePutRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/builder", {
    method: "PUT",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("GET /api/builder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset chainable query mock
    mockWhere.mockReturnThis();
    mockLimit.mockReturnThis();
    mockGet.mockResolvedValue({ empty: true, docs: [] });
    changeBuilderHandle.mockImplementation(async (_uid, handle) => ({
      handle,
    }));
    clearBuilderPublication.mockResolvedValue({ privacy: "private" });
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
  });

  it("returns builder when it exists", async () => {
    const builder = { uid: "user-1", name: "Jane", track: "builder" };
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(builder as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    // The route applies the explicit client-safe builder projection.
    expect(data.builder).toEqual({ ...builder, hasApiKey: false });
  });

  it("does not return provider ciphertext or profile share tokens", async () => {
    const builder = {
      uid: "user-1",
      name: "Jane",
      track: "builder",
      githubAccessToken: "github-ciphertext",
      linearAccessToken: "linear-ciphertext",
      linearWebhookSecret: "linear-webhook-ciphertext",
      googleCalendarRefreshToken: "calendar-ciphertext",
      shareToken: "profile-token",
      apiKeyHash: "hash",
    };
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(builder as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.builder).toMatchObject({ uid: "user-1", hasApiKey: true });
    expect(data.builder).not.toHaveProperty("githubAccessToken");
    expect(data.builder).not.toHaveProperty("linearAccessToken");
    expect(data.builder).not.toHaveProperty("linearWebhookSecret");
    expect(data.builder).not.toHaveProperty("googleCalendarRefreshToken");
    expect(data.builder).not.toHaveProperty("shareToken");
    expect(data.builder).not.toHaveProperty("apiKeyHash");
    expect(toClientSafeBuilder).toHaveBeenCalledWith(builder);
  });

  it("returns { builder: null } when builder does not exist", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.builder).toBeNull();
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Failed to fetch builder");
  });
});

describe("POST /api/builder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset workspace creation mocks
    mockSet.mockResolvedValue(undefined);
    mockDoc.mockReturnValue({ set: mockSet });
    vi.mocked(patchBuilder).mockResolvedValue(undefined);
    changeBuilderHandle.mockImplementation(async (_uid, handle) => ({
      handle,
    }));
    clearBuilderPublication.mockResolvedValue({ privacy: "private" });
  });

  it("rejects malformed JSON and invalid onboarding fields before writing", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser);
    const malformed = await POST(
      new Request("http://localhost/api/builder", {
        method: "POST",
        body: "{",
      }),
    );
    const invalid = await POST(makePostRequest({ name: ["Jane"] }));

    expect(malformed.status).toBe(400);
    expect(invalid.status).toBe(400);
    expect(createBuilder).not.toHaveBeenCalled();
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);

    const res = await POST(makePostRequest({ name: "Jane" }));
    expect(res.status).toBe(401);
  });

  it("creates a builder and returns 201", async () => {
    const created = {
      uid: "user-1",
      name: "Jane",
      handle: "jane",
      track: "builder",
      tags: [],
    };
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);
    vi.mocked(createBuilder).mockResolvedValue(created as any);
    vi.mocked(patchBuilder).mockResolvedValue(undefined);

    const res = await POST(makePostRequest({ name: "Jane", track: "builder" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.builder).toEqual({ ...created, hasApiKey: false });
    expect(data).not.toHaveProperty("defaultProject");
    expect(vi.mocked(createBuilder)).toHaveBeenCalledWith(
      expect.objectContaining({
        uid: "user-1",
        name: "Jane",
        email: "test@example.com",
        track: "builder",
        mode: "solo",
      }),
    );
    // Projects live in the record; onboarding never writes one.
    expect(vi.mocked(patchBuilder)).not.toHaveBeenCalled();
  });

  it("returns existing builder without creating a new one", async () => {
    const existing = {
      uid: "user-1",
      name: "Jane",
      handle: "jane",
      defaultProjectId: "proj-existing",
    };
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(existing as any);

    const res = await POST(makePostRequest({ name: "Jane" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.builder).toEqual({ ...existing, hasApiKey: false });
    expect(vi.mocked(createBuilder)).not.toHaveBeenCalled();
  });

  it("honors skipDefaultProject when retrying an existing account-first builder", async () => {
    const existing = {
      uid: "user-1",
      name: "Jane",
      handle: "jane",
    };
    // SAFETY: The auth mock only needs the fields POST reads from a decoded token.
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    // SAFETY: The route accepts legacy Builder records with optional onboarding fields.
    vi.mocked(getBuilder).mockResolvedValue(existing as any);

    const response = await POST(
      makePostRequest({ name: "Jane", skipDefaultProject: true }),
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.builder).toEqual({ ...existing, hasApiKey: false });
    expect(data).not.toHaveProperty("defaultProject");
    expect(data).not.toHaveProperty("firstWorkEntry");
    expect(patchBuilder).not.toHaveBeenCalled();
  });

  it("returns 400 when name is missing", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await POST(makePostRequest({}));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("name is required");
  });

  it("returns 400 when name is empty", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await POST(makePostRequest({ name: "   " }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when projectTitle exceeds 500 chars", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await POST(
      makePostRequest({ name: "Jane", projectTitle: "x".repeat(501) }),
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Field too long");
  });

  it.each([
    "javascript:alert(1)",
    "data:image/png;base64,unsafe",
    "not a url",
    42,
  ])(
    "rejects an unsafe Builder avatar before onboarding: %s",
    async (avatarUrl) => {
      vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
      vi.mocked(getBuilder).mockResolvedValue(null);

      const response = await POST(makePostRequest({ name: "Jane", avatarUrl }));

      expect(response.status).toBe(400);
      expect(createBuilder).not.toHaveBeenCalled();
    },
  );

  it("trims a valid Builder avatar before creation", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);
    vi.mocked(createBuilder).mockResolvedValue({
      uid: "user-1",
      name: "Jane",
      handle: "jane",
      tags: [],
    } as any);

    const response = await POST(
      makePostRequest({
        name: "Jane",
        avatarUrl: " https://images.example.com/jane.png ",
        skipDefaultProject: true,
      }),
    );

    expect(response.status).toBe(201);
    expect(createBuilder).toHaveBeenCalledWith(
      expect.objectContaining({
        avatarUrl: "https://images.example.com/jane.png",
      }),
    );
  });

  it("returns 400 when projectDescription exceeds 2000 chars", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await POST(
      makePostRequest({
        name: "Jane",
        projectDescription: "x".repeat(2001),
      }),
    );
    expect(res.status).toBe(400);
  });

  it("sanitizes tags: trims, lowercases, limits to 10", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);
    vi.mocked(createBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
      tags: [],
    } as any);
    vi.mocked(patchBuilder).mockResolvedValue(undefined);

    const tags = Array.from({ length: 15 }, (_, i) => `  Tag${i}  `);
    await POST(makePostRequest({ name: "Jane", tags }));

    expect(vi.mocked(createBuilder)).toHaveBeenCalledWith(
      expect.objectContaining({
        tags: expect.arrayContaining(["tag0", "tag1"]),
      }),
    );
    const callTags = vi.mocked(createBuilder).mock.calls[0]![0].tags!;
    expect(callTags).toHaveLength(10);
    expect(callTags[0]).toBe("tag0");
  });

  it("rejects over-long tags, unknown seeking types, and over-long names on create", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const longTag = await POST(
      makePostRequest({ name: "Jane", tags: ["x".repeat(41)] }),
    );
    expect(longTag.status).toBe(400);

    const badSeeking = await POST(
      makePostRequest({ name: "Jane", seekingTypes: ["<script>"] }),
    );
    expect(badSeeking.status).toBe(400);

    const longName = await POST(makePostRequest({ name: "n".repeat(101) }));
    expect(longName.status).toBe(400);
    expect(vi.mocked(createBuilder)).not.toHaveBeenCalled();
  });

  it("stores the email only when the token says it is verified", async () => {
    vi.mocked(getBuilder).mockResolvedValue(null);
    // SAFETY: POST returns the created Builder as-is; only uid, handle, and tags are read.
    vi.mocked(createBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
      tags: [],
    } as any);
    vi.mocked(patchBuilder).mockResolvedValue(undefined);

    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      ...mockUser,
      email: "victim@example.com",
      emailVerified: false,
    });
    await POST(
      makePostRequest({
        name: "Jane",
        seekingTypes: ["internship", "mentorship"],
      }),
    );
    expect(vi.mocked(createBuilder)).toHaveBeenLastCalledWith(
      expect.objectContaining({
        email: "",
        seekingTypes: ["internship", "mentorship"],
      }),
    );

    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    await POST(makePostRequest({ name: "Jane" }));
    expect(vi.mocked(createBuilder)).toHaveBeenLastCalledWith(
      expect.objectContaining({ email: "test@example.com" }),
    );
  });

  it("defaults track to builder when invalid", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);
    vi.mocked(createBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
      tags: [],
    } as any);
    vi.mocked(patchBuilder).mockResolvedValue(undefined);

    await POST(makePostRequest({ name: "Jane", track: "unknown" }));

    expect(vi.mocked(createBuilder)).toHaveBeenCalledWith(
      expect.objectContaining({ track: "builder" }),
    );
  });

  it("fails closed for retired contributed-work onboarding", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);

    const res = await POST(
      makePostRequest({
        handle: "contributor",
        ownershipIntent: "contributed",
        artifact: {
          title: "Source-owned work",
          sourceUrl: "https://example.com/source-owned",
        },
      }),
    );

    expect(res.status).toBe(410);
    expect(await res.json()).toEqual({
      error: "Contributed-work onboarding is no longer available",
    });
    expect(vi.mocked(getBuilder)).not.toHaveBeenCalled();
    expect(vi.mocked(createBuilder)).not.toHaveBeenCalled();
  });

  it("returns 500 when createBuilder throws", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);
    vi.mocked(createBuilder).mockRejectedValue(new Error("DB error"));

    const res = await POST(makePostRequest({ name: "Jane" }));
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Failed to create builder profile");
  });
});

describe("PUT /api/builder", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWhere.mockReturnThis();
    mockLimit.mockReturnThis();
    mockGet.mockResolvedValue({ empty: true, docs: [] });
    changeBuilderHandle.mockImplementation(async (_uid, handle) => ({
      handle,
    }));
    clearBuilderPublication.mockResolvedValue({ privacy: "private" });
  });

  it("rejects over-long tags, unknown seeking types, and over-long names on update", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser);
    // SAFETY: Validation rejects these bodies before PUT reads anything beyond the stored uid and handle.
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
      tags: [],
    } as any);

    for (const body of [
      { tags: ["ok", "y".repeat(41)] },
      { seekingTypes: ["job", "anything-else"] },
      { name: "n".repeat(101) },
    ]) {
      const response = await PUT(makePutRequest(body));
      expect(response.status).toBe(400);
    }
    expect(vi.mocked(patchBuilder)).not.toHaveBeenCalled();
  });

  it("rejects a non-object patch before writing", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser);
    const response = await PUT(
      new Request("http://localhost/api/builder", {
        method: "PUT",
        body: "[]",
      }),
    );

    expect(response.status).toBe(400);
    expect(patchBuilder).not.toHaveBeenCalled();
  });

  it("turns an older organization search opt-in off and keeps its stored choices", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder)
      .mockResolvedValueOnce({
        uid: "user-1",
        handle: "jane",
        name: "Jane",
        discovery: {
          enabled: true,
          allowedOrgTypes: ["recruiter"],
          searchableFields: {
            skills: true,
            school: true,
            location: true,
            graduationYear: true,
            metrics: false,
          },
        },
      } as any)
      .mockResolvedValueOnce({
        uid: "user-1",
        handle: "jane",
        name: "Jane",
      } as any);
    vi.mocked(patchBuilder).mockResolvedValue(undefined);

    const res = await PUT(
      makePutRequest({
        discovery: {
          enabled: false,
          allowedOrgTypes: ["accelerator"],
        },
      }),
    );

    expect(res.status).toBe(200);
    expect(vi.mocked(patchBuilder)).toHaveBeenCalledWith("user-1", {
      discovery: {
        enabled: false,
        allowedOrgTypes: ["recruiter"],
        searchableFields: {
          skills: true,
          school: true,
          location: true,
          graduationYear: true,
          metrics: false,
        },
      },
    });
  });

  /** Jane, signed in, with a stored Builder and nothing else. */
  function signInJane() {
    // SAFETY: the route reads only the subject's uid and email.
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(
      // SAFETY: the route reads only uid, handle and name from the Builder.
      {
        uid: "user-1",
        handle: "jane",
        name: "Jane",
      } as any,
    );
  }

  it.each([
    { enabled: true },
    { searchableFields: { skills: true } },
    null,
    "on",
  ])("refuses an organization search opt-in: %j", async (discovery) => {
    signInJane();

    const res = await PUT(makePutRequest({ discovery }));

    expect(res.status).toBe(400);
    expect(vi.mocked(patchBuilder)).not.toHaveBeenCalled();
  });

  it.each([
    { privacy: "public" },
    { privacy: "link" },
    { profilePublic: true },
    { privacy: "private", profilePublic: true },
  ])("refuses to publish a builder page: %j", async (body) => {
    signInJane();

    const res = await PUT(makePutRequest(body));

    expect(res.status).toBe(400);
    expect(clearBuilderPublication).not.toHaveBeenCalled();
    expect(vi.mocked(patchBuilder)).not.toHaveBeenCalled();
  });

  it.each([{ privacy: "private" }, { profilePublic: false }])(
    "clears an older page choice through the identity owner: %j",
    async (body) => {
      signInJane();

      const res = await PUT(makePutRequest(body));

      expect(res.status).toBe(200);
      expect(clearBuilderPublication).toHaveBeenCalledWith("user-1");
      expect(vi.mocked(patchBuilder)).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["projectUrl", "javascript:alert(1)"],
    ["githubRepoUrl", "data:text/html,unsafe"],
    ["avatarUrl", "not a url"],
  ])("rejects unsafe %s with 400 before persistence", async (field, value) => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
      name: "Jane",
    } as any);

    const response = await PUT(makePutRequest({ [field]: value }));

    expect(response.status).toBe(400);
    expect(patchBuilder).not.toHaveBeenCalled();
  });

  it.each([
    null,
    { website: "javascript:alert(1)" },
    { website: 42 },
    { mastodon: "https://social.example/@jane" },
  ])("rejects malformed or unsafe social links: %j", async (socialLinks) => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
      name: "Jane",
    } as any);

    const response = await PUT(makePutRequest({ socialLinks }));

    expect(response.status).toBe(400);
    expect(patchBuilder).not.toHaveBeenCalled();
  });

  it("normalizes valid web URLs and preserves explicit URL clears", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder)
      .mockResolvedValueOnce({
        uid: "user-1",
        handle: "jane",
        name: "Jane",
      } as any)
      .mockResolvedValueOnce({
        uid: "user-1",
        handle: "jane",
        name: "Jane",
        projectUrl: "https://example.com/project",
      } as any);
    vi.mocked(patchBuilder).mockResolvedValue(undefined);

    const response = await PUT(
      makePutRequest({
        projectUrl: " https://example.com/project ",
        githubRepoUrl: "",
        avatarUrl: "http://images.example.com/jane.png",
        socialLinks: {
          website: " https://example.com ",
          github: "",
        },
      }),
    );

    expect(response.status).toBe(200);
    expect(patchBuilder).toHaveBeenCalledWith("user-1", {
      projectUrl: "https://example.com/project",
      githubRepoUrl: "",
      avatarUrl: "http://images.example.com/jane.png",
      socialLinks: {
        website: "https://example.com",
        github: "",
      },
    });
  });

  it("rejects mixed identity and profile writes before persisting anything", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
      name: "Jane",
    } as any);

    const res = await PUT(
      makePutRequest({ handle: "new-jane", name: "Changed anyway" }),
    );

    expect(res.status).toBe(400);
    expect(vi.mocked(patchBuilder)).not.toHaveBeenCalled();
    expect(changeBuilderHandle).not.toHaveBeenCalled();
    expect(clearBuilderPublication).not.toHaveBeenCalled();
  });

  it("routes compatibility handle changes through the transactional owner", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder)
      .mockResolvedValueOnce({
        uid: "user-1",
        handle: "jane",
        name: "Jane",
      } as any)
      .mockResolvedValueOnce({
        uid: "user-1",
        handle: "new-jane",
        name: "Jane",
      } as any);

    const res = await PUT(makePutRequest({ handle: "new-jane" }));

    expect(res.status).toBe(200);
    expect(changeBuilderHandle).toHaveBeenCalledWith("user-1", "new-jane");
    expect(vi.mocked(patchBuilder)).not.toHaveBeenCalled();
  });

  it("treats an unchanged handle as no identity transition", async () => {
    // SAFETY: The auth mock only needs the fields PUT reads from a decoded token.
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    // SAFETY: PUT reads only the stored handle from this partial Builder.
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
      name: "Jane",
    } as any);

    const res = await PUT(makePutRequest({ handle: "Jane", name: "Jane Doe" }));

    expect(res.status).toBe(200);
    expect(changeBuilderHandle).not.toHaveBeenCalled();
    expect(vi.mocked(patchBuilder)).toHaveBeenCalledWith("user-1", {
      name: "Jane Doe",
    });
  });

  it("lists every accepted theme when the theme is invalid", async () => {
    // SAFETY: The auth mock only needs the fields PUT reads from a decoded token.
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    // SAFETY: PUT reads only the stored handle from this partial Builder.
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      handle: "jane",
    } as any);

    const res = await PUT(makePutRequest({ theme: "neon" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe(
      "theme must be one of: midnight, graphite, lake, indigo",
    );
    expect(vi.mocked(patchBuilder)).not.toHaveBeenCalled();
  });
});
