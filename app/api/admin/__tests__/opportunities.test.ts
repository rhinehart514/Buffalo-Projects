import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: vi.fn(),
}));

vi.mock("@/services/acceleratorService", () => ({
  listOpportunities: vi.fn(),
  createOpportunity: vi.fn(),
  updateOpportunity: vi.fn(),
  deleteOpportunity: vi.fn(),
}));

import { verifyAdmin } from "@/lib/adminAuth";
import {
  listOpportunities,
  createOpportunity,
  updateOpportunity,
  deleteOpportunity,
} from "@/services/acceleratorService";
import { GET, POST } from "../../admin/opportunities/route";
import { PUT, DELETE } from "../../admin/opportunities/[id]/route";

const mockAdmin = { uid: "admin-1" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/admin/opportunities", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/admin/opportunities", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makePutRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/admin/opportunities/opp-1", {
    method: "PUT",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makeDeleteRequest(): Request {
  return new Request("http://localhost/api/admin/opportunities/opp-1", {
    method: "DELETE",
    headers: { Authorization: "Bearer mock-token" },
  });
}

// ── GET /api/admin/opportunities ────────────────────────────────────

describe("GET /api/admin/opportunities", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns opportunities list", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const opps = [{ id: "opp-1", title: "Grant" }];
    vi.mocked(listOpportunities).mockResolvedValue(opps as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.opportunities).toEqual(opps);
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(listOpportunities).mockRejectedValue(new Error("fail"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
  });
});

// ── POST /api/admin/opportunities ───────────────────────────────────

describe("POST /api/admin/opportunities", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await POST(
      makePostRequest({
        title: "Job",
        organization: "Org",
        type: "job",
        link: "https://x.com",
      }),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when title is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await POST(
      makePostRequest({
        organization: "Org",
        type: "job",
        link: "https://x.com",
      }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when organization is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await POST(
      makePostRequest({ title: "Job", type: "job", link: "https://x.com" }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when type is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await POST(
      makePostRequest({
        title: "Job",
        organization: "Org",
        link: "https://x.com",
      }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when link is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await POST(
      makePostRequest({ title: "Job", organization: "Org", type: "job" }),
    );
    expect(res.status).toBe(400);
  });

  it("creates opportunity and returns 201", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const opp = { id: "opp-1", title: "Grant" };
    vi.mocked(createOpportunity).mockResolvedValue(opp as any);

    const res = await POST(
      makePostRequest({
        title: "Grant",
        description: "A grant",
        organization: "Foundation",
        type: "grant",
        tags: ["funding"],
        deadline: "2026-04-01",
        link: "https://foundation.org",
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.opportunity).toEqual(opp);
    expect(vi.mocked(createOpportunity)).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Grant",
        organization: "Foundation",
        type: "grant",
        addedBy: "admin-1",
        active: true,
      }),
    );
  });

  it("defaults description to empty string and tags to empty array", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(createOpportunity).mockResolvedValue({ id: "opp-1" } as any);

    await POST(
      makePostRequest({
        title: "Job",
        organization: "Org",
        type: "job",
        link: "https://x.com",
      }),
    );

    expect(vi.mocked(createOpportunity)).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "",
        tags: [],
      }),
    );
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(createOpportunity).mockRejectedValue(new Error("fail"));

    const res = await POST(
      makePostRequest({
        title: "Job",
        organization: "Org",
        type: "job",
        link: "https://x.com",
      }),
    );
    expect(res.status).toBe(500);
  });
});

// ── PUT /api/admin/opportunities/[id] ───────────────────────────────

describe("PUT /api/admin/opportunities/[id]", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await PUT(makePutRequest({ active: false }), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    expect(res.status).toBe(401);
  });

  it("updates opportunity successfully", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(updateOpportunity).mockResolvedValue(undefined as any);

    const res = await PUT(makePutRequest({ active: false, title: "Updated" }), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(vi.mocked(updateOpportunity)).toHaveBeenCalledWith("opp-1", {
      active: false,
      title: "Updated",
    });
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(updateOpportunity).mockRejectedValue(new Error("fail"));

    const res = await PUT(makePutRequest({ active: false }), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    expect(res.status).toBe(500);
  });
});

// ── DELETE /api/admin/opportunities/[id] ────────────────────────────

describe("DELETE /api/admin/opportunities/[id]", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await DELETE(makeDeleteRequest(), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    expect(res.status).toBe(401);
  });

  it("deletes opportunity successfully", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(deleteOpportunity).mockResolvedValue(undefined as any);

    const res = await DELETE(makeDeleteRequest(), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(vi.mocked(deleteOpportunity)).toHaveBeenCalledWith("opp-1");
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(deleteOpportunity).mockRejectedValue(new Error("fail"));

    const res = await DELETE(makeDeleteRequest(), {
      params: Promise.resolve({ id: "opp-1" }),
    });
    expect(res.status).toBe(500);
  });
});
