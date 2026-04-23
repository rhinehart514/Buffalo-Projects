import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: vi.fn(),
}));

vi.mock("@/services/acceleratorService", () => ({
  listApplications: vi.fn(),
  updateApplicationStatus: vi.fn(),
}));

const { mockUpdate, mockGet, _mockDoc, mockCollection } = vi.hoisted(() => {
  const mockUpdate = vi.fn().mockResolvedValue(undefined);
  const mockGet = vi.fn();
  const _mockDoc = vi
    .fn()
    .mockReturnValue({ get: mockGet, update: mockUpdate });
  const mockCollection = vi.fn().mockReturnValue({ doc: _mockDoc });
  return { mockUpdate, mockGet, _mockDoc, mockCollection };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

vi.mock("@/utils/env", () => ({
  isEmailConfigured: vi.fn().mockReturnValue(false),
  getEmailConfig: vi.fn().mockReturnValue({ provider: "" }),
  getSiteUrl: vi.fn().mockReturnValue("https://test.com"),
  isDevelopment: vi.fn().mockReturnValue(false),
}));

import { verifyAdmin } from "@/lib/adminAuth";
import {
  listApplications,
  updateApplicationStatus,
} from "@/services/acceleratorService";
import { GET, PATCH } from "../../admin/applications/route";
import { POST as acceptPOST } from "../../admin/applications/[id]/accept/route";
import { POST as rejectPOST } from "../../admin/applications/[id]/reject/route";

const mockAdmin = { uid: "admin-1", email: "admin@test.com" };

function makeGetRequest(params = ""): Request {
  return new Request(`http://localhost/api/admin/applications${params}`, {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePatchRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/admin/applications", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makePostRequest(): Request {
  return new Request("http://localhost/api/admin/applications/app-1/accept", {
    method: "POST",
    headers: { Authorization: "Bearer mock-token" },
  });
}

// ── GET /api/admin/applications ─────────────────────────────────────

describe("GET /api/admin/applications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("Unauthorized");
  });

  it("returns all applications without status filter", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(listApplications).mockResolvedValue([
      { id: "1", name: "Jane" },
    ] as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.applications).toHaveLength(1);
    expect(vi.mocked(listApplications)).toHaveBeenCalledWith(undefined);
  });

  it("passes status filter to service", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(listApplications).mockResolvedValue([]);

    await GET(makeGetRequest("?status=pending"));

    expect(vi.mocked(listApplications)).toHaveBeenCalledWith("pending");
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(listApplications).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to list applications");
  });
});

// ── PATCH /api/admin/applications ───────────────────────────────────

describe("PATCH /api/admin/applications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await PATCH(
      makePatchRequest({ id: "1", status: "accepted", reviewedBy: "admin" }),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when id is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await PATCH(
      makePatchRequest({ status: "accepted", reviewedBy: "admin" }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when status is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await PATCH(makePatchRequest({ id: "1", reviewedBy: "admin" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when reviewedBy is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await PATCH(makePatchRequest({ id: "1", status: "accepted" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid status value", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await PATCH(
      makePatchRequest({ id: "1", status: "maybe", reviewedBy: "admin" }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(
      "Status must be 'accepted' or 'rejected'",
    );
  });

  it("updates application status successfully", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(updateApplicationStatus).mockResolvedValue(undefined as any);

    const res = await PATCH(
      makePatchRequest({
        id: "app-1",
        status: "accepted",
        reviewedBy: "admin-1",
        podId: "pod-1",
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(vi.mocked(updateApplicationStatus)).toHaveBeenCalledWith(
      "app-1",
      "accepted",
      "admin-1",
      "pod-1",
    );
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(updateApplicationStatus).mockRejectedValue(new Error("fail"));

    const res = await PATCH(
      makePatchRequest({
        id: "1",
        status: "rejected",
        reviewedBy: "admin",
      }),
    );
    expect(res.status).toBe(500);
  });
});

// ── POST /api/admin/applications/[id]/accept ────────────────────────

describe("POST /api/admin/applications/[id]/accept", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await acceptPOST(makePostRequest(), {
      params: Promise.resolve({ id: "app-1" }),
    });
    expect(res.status).toBe(401);
  });

  it("returns 404 when application does not exist", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockResolvedValue({ exists: false });

    const res = await acceptPOST(makePostRequest(), {
      params: Promise.resolve({ id: "app-1" }),
    });
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Application not found");
  });

  it("returns 400 when application already accepted", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockResolvedValue({
      exists: true,
      data: () => ({ status: "accepted", name: "Jane", email: "j@test.com" }),
    });

    const res = await acceptPOST(makePostRequest(), {
      params: Promise.resolve({ id: "app-1" }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Application already accepted");
  });

  it("accepts application and returns invite token", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockResolvedValue({
      exists: true,
      data: () => ({ status: "pending", name: "Jane", email: "j@test.com" }),
    });
    mockUpdate.mockResolvedValue(undefined);

    const res = await acceptPOST(makePostRequest(), {
      params: Promise.resolve({ id: "app-1" }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.inviteToken).toBeDefined();
    expect(typeof data.inviteToken).toBe("string");
    expect(data.inviteToken.length).toBe(64); // 32 bytes hex
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "accepted",
        inviteStatus: "sent",
        reviewedBy: "admin-1",
      }),
    );
  });
});

// ── POST /api/admin/applications/[id]/reject ────────────────────────

describe("POST /api/admin/applications/[id]/reject", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await rejectPOST(makePostRequest(), {
      params: Promise.resolve({ id: "app-1" }),
    });
    expect(res.status).toBe(401);
  });

  it("returns 404 when application does not exist", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockResolvedValue({ exists: false });

    const res = await rejectPOST(makePostRequest(), {
      params: Promise.resolve({ id: "app-1" }),
    });
    expect(res.status).toBe(404);
  });

  it("rejects application successfully", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockResolvedValue({
      exists: true,
      data: () => ({ status: "pending" }),
    });
    mockUpdate.mockResolvedValue(undefined);

    const res = await rejectPOST(makePostRequest(), {
      params: Promise.resolve({ id: "app-1" }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "rejected",
        reviewedBy: "admin-1",
      }),
    );
  });
});
