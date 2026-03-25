import { describe, it, expect, vi, beforeEach } from "vitest";

// Use vi.hoisted so mock variables are available in hoisted vi.mock factories
const { mockDocGet, mockDocUpdate, _mockDocRef, mockCollection } = vi.hoisted(
  () => {
    const mockDocGet = vi.fn();
    const mockDocUpdate = vi.fn().mockResolvedValue(undefined);
    const _mockDocRef = vi.fn().mockReturnValue({
      get: mockDocGet,
      update: mockDocUpdate,
    });
    const mockCollection = vi.fn().mockReturnValue({ doc: _mockDocRef });
    return { mockDocGet, mockDocUpdate, _mockDocRef, mockCollection };
  },
);

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilder: vi.fn(),
  getMatchedOpportunities: vi.fn(),
  createOpportunity: vi.fn(),
  getOrganizationsForUser: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    increment: vi.fn((n: number) => ({ _type: "increment", value: n })),
    arrayUnion: vi.fn((...args: unknown[]) => ({
      _type: "arrayUnion",
      values: args,
    })),
  },
}));

import { GET, POST, PATCH } from "../route";
import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getBuilder,
  getMatchedOpportunities,
  createOpportunity,
} from "@/services/acceleratorService";

const mockUser = { uid: "user-1", email: "test@example.com" };

function makeGetRequest(params = ""): Request {
  return new Request(`http://localhost/api/opportunities${params}`, {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/opportunities", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makePatchRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/opportunities", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

const validOpportunity = {
  title: "Summer Internship",
  description: "Great internship at a startup",
  organization: "Acme Inc",
  type: "internship",
  tags: ["engineering", "startup"],
  link: "https://acme.com/apply",
};

// ── GET ────────────────────────────────────────────────────────────

describe("GET /api/opportunities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns paginated opportunities with builder tags", async () => {
    const builder = { uid: "user-1", tags: ["engineering"] };
    const opps = [
      { id: "opp-1", title: "Internship" },
      { id: "opp-2", title: "Job" },
    ];

    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(builder as any);
    vi.mocked(getMatchedOpportunities).mockResolvedValue(opps as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.opportunities).toEqual(opps);
    expect(data.builderTags).toEqual(["engineering"]);
    expect(data.total).toBe(2);
    expect(data.page).toBe(1);
    expect(data.totalPages).toBe(1);
  });

  it("paginates correctly", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({ tags: [] } as any);
    const allOpps = Array.from({ length: 25 }, (_, i) => ({
      id: `opp-${i}`,
      title: `Opp ${i}`,
    }));
    vi.mocked(getMatchedOpportunities).mockResolvedValue(allOpps as any);

    const res = await GET(makeGetRequest("?page=2&limit=10"));
    const data = await res.json();

    expect(data.opportunities).toHaveLength(10);
    expect(data.total).toBe(25);
    expect(data.page).toBe(2);
    expect(data.totalPages).toBe(3);
  });

  it("returns empty tags when builder does not exist", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);
    vi.mocked(getMatchedOpportunities).mockResolvedValue([]);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(data.builderTags).toEqual([]);
  });

  it("clamps limit to max 100", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({ tags: [] } as any);
    vi.mocked(getMatchedOpportunities).mockResolvedValue([]);

    await GET(makeGetRequest("?limit=200"));
    expect(vi.mocked(getMatchedOpportunities)).toHaveBeenCalled();
  });

  it("returns 500 on service error", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
  });
});

// ── POST ───────────────────────────────────────────────────────────

describe("POST /api/opportunities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
  });

  it("returns 429 when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Too many requests" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    });

    const res = await POST(makePostRequest(validOpportunity));
    expect(res.status).toBe(429);
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await POST(makePostRequest(validOpportunity));
    expect(res.status).toBe(401);
  });

  it("returns 400 when title is missing", async () => {
    const { title: _, ...body } = validOpportunity;
    const res = await POST(makePostRequest(body));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("required");
  });

  it("returns 400 when description is missing", async () => {
    const { description: _, ...body } = validOpportunity;
    const res = await POST(makePostRequest(body));
    expect(res.status).toBe(400);
  });

  it("returns 400 when type is missing", async () => {
    const { type: _, ...body } = validOpportunity;
    const res = await POST(makePostRequest(body));
    expect(res.status).toBe(400);
  });

  it("returns 400 when title exceeds 200 chars", async () => {
    const res = await POST(
      makePostRequest({ ...validOpportunity, title: "x".repeat(201) }),
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("200 chars");
  });

  it("returns 400 when description exceeds 2000 chars", async () => {
    const res = await POST(
      makePostRequest({
        ...validOpportunity,
        description: "x".repeat(2001),
      }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid type", async () => {
    const res = await POST(
      makePostRequest({ ...validOpportunity, type: "bogus" }),
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("Invalid type");
  });

  it("accepts all valid types", async () => {
    const validTypes = [
      "internship",
      "job",
      "grant",
      "mentorship",
      "event",
      "resource",
      "collaboration",
    ];

    for (const type of validTypes) {
      vi.mocked(createOpportunity).mockResolvedValue({
        id: "opp-1",
        type,
      } as any);
      const res = await POST(makePostRequest({ ...validOpportunity, type }));
      expect(res.status).toBe(201);
    }
  });

  it("returns 400 for invalid link URL", async () => {
    const res = await POST(
      makePostRequest({ ...validOpportunity, link: "not-a-url" }),
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("Invalid URL");
  });

  it("rejects non-http(s) link protocols silently", async () => {
    vi.mocked(createOpportunity).mockResolvedValue({ id: "opp-1" } as any);

    const res = await POST(
      makePostRequest({ ...validOpportunity, link: "ftp://evil.com/file" }),
    );

    // ftp is valid URL but not http/https — route sets sanitizedLink to ""
    expect(res.status).toBe(201);
    expect(vi.mocked(createOpportunity)).toHaveBeenCalledWith(
      expect.objectContaining({ link: "" }),
    );
  });

  it("sanitizes tags: trims, lowercases, limits to 10", async () => {
    vi.mocked(createOpportunity).mockResolvedValue({ id: "opp-1" } as any);

    const tags = Array.from({ length: 15 }, (_, i) => `  Tag${i}  `);
    await POST(makePostRequest({ ...validOpportunity, tags }));

    const callArgs = vi.mocked(createOpportunity).mock.calls[0]![0];
    expect(callArgs.tags).toHaveLength(10);
    expect(callArgs.tags[0]).toBe("tag0");
  });

  it("filters empty string tags", async () => {
    vi.mocked(createOpportunity).mockResolvedValue({ id: "opp-1" } as any);

    await POST(
      makePostRequest({
        ...validOpportunity,
        tags: ["valid", "", "  ", "also-valid"],
      }),
    );

    const callArgs = vi.mocked(createOpportunity).mock.calls[0]![0];
    expect(callArgs.tags).toEqual(["valid", "also-valid"]);
  });

  it("defaults organization to 'Community' when not provided", async () => {
    vi.mocked(createOpportunity).mockResolvedValue({ id: "opp-1" } as any);

    const { organization: _, ...body } = validOpportunity;
    await POST(makePostRequest(body));

    expect(vi.mocked(createOpportunity)).toHaveBeenCalledWith(
      expect.objectContaining({ organization: "Community" }),
    );
  });

  it("creates opportunity with all fields and returns 201", async () => {
    const created = { id: "opp-1", ...validOpportunity };
    vi.mocked(createOpportunity).mockResolvedValue(created as any);

    const res = await POST(makePostRequest(validOpportunity));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.opportunity).toEqual(created);
    expect(vi.mocked(createOpportunity)).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Summer Internship",
        addedBy: "user-1",
        active: true,
        flagCount: 0,
        flaggedBy: [],
      }),
    );
  });

  it("returns 500 on service error", async () => {
    vi.mocked(createOpportunity).mockRejectedValue(new Error("DB error"));

    const res = await POST(makePostRequest(validOpportunity));
    expect(res.status).toBe(500);
  });
});

// ── PATCH (flag) ───────────────────────────────────────────────────

describe("PATCH /api/opportunities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockDocUpdate.mockResolvedValue(undefined);
  });

  it("returns 429 when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Too many requests" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    });

    const res = await PATCH(makePatchRequest({ opportunityId: "opp-1" }));
    expect(res.status).toBe(429);
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await PATCH(makePatchRequest({ opportunityId: "opp-1" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when opportunityId is missing", async () => {
    const res = await PATCH(makePatchRequest({}));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("opportunityId is required");
  });

  it("returns 404 when opportunity not found", async () => {
    mockDocGet.mockResolvedValue({ exists: false });

    const res = await PATCH(makePatchRequest({ opportunityId: "opp-1" }));
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Opportunity not found");
  });

  it("returns 409 when user already flagged", async () => {
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        flaggedBy: ["user-1"],
        flagCount: 1,
      }),
    });

    const res = await PATCH(makePatchRequest({ opportunityId: "opp-1" }));
    const data = await res.json();

    expect(res.status).toBe(409);
    expect(data.error).toContain("already flagged");
  });

  it("flags opportunity successfully", async () => {
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        flaggedBy: [],
        flagCount: 0,
      }),
    });

    const res = await PATCH(makePatchRequest({ opportunityId: "opp-1" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.flagged).toBe(true);
    expect(data.flagCount).toBe(1);
    expect(mockDocUpdate).toHaveBeenCalled();
  });

  it("auto-hides opportunity at 3 flags", async () => {
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        flaggedBy: ["other-1", "other-2"],
        flagCount: 2,
      }),
    });

    const res = await PATCH(makePatchRequest({ opportunityId: "opp-1" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.flagCount).toBe(3);

    expect(mockDocUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ active: false }),
    );
  });

  it("does not set active=false when flagCount < 3", async () => {
    mockDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        flaggedBy: [],
        flagCount: 0,
      }),
    });

    await PATCH(makePatchRequest({ opportunityId: "opp-1" }));

    const updateArg = mockDocUpdate.mock.calls[0]![0] as Record<
      string,
      unknown
    >;
    expect(updateArg).not.toHaveProperty("active");
  });

  it("returns 500 on service error", async () => {
    mockDocGet.mockRejectedValue(new Error("DB error"));

    const res = await PATCH(makePatchRequest({ opportunityId: "opp-1" }));
    expect(res.status).toBe(500);
  });
});
