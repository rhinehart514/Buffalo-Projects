import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: vi.fn(),
}));

vi.mock("@/services/acceleratorService", () => ({
  createPod: vi.fn(),
  listPods: vi.fn(),
  addToPod: vi.fn(),
}));

import { verifyAdmin } from "@/lib/adminAuth";
import { createPod, listPods, addToPod } from "@/services/acceleratorService";
import { GET, POST, PATCH } from "../../admin/pods/route";

const mockAdmin = { uid: "admin-1" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/admin/pods", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/admin/pods", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makePatchRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/admin/pods", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("GET /api/admin/pods", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns pods list", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const pods = [{ id: "pod-1", name: "Alpha" }];
    vi.mocked(listPods).mockResolvedValue(pods as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual(pods);
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(listPods).mockRejectedValue(new Error("fail"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
  });
});

describe("POST /api/admin/pods", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await POST(makePostRequest({ name: "Pod", leadId: "l1" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when name is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await POST(makePostRequest({ leadId: "l1" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when leadId is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await POST(makePostRequest({ name: "Pod" }));
    expect(res.status).toBe(400);
  });

  it("creates pod and returns 201", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const pod = { id: "pod-1", name: "Alpha" };
    vi.mocked(createPod).mockResolvedValue(pod as any);

    const res = await POST(
      makePostRequest({ name: "Alpha", leadId: "l1", memberIds: ["m1"] }),
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual(pod);
    expect(vi.mocked(createPod)).toHaveBeenCalledWith({
      name: "Alpha",
      leadId: "l1",
      memberIds: ["m1"],
    });
  });

  it("defaults memberIds to empty array", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(createPod).mockResolvedValue({ id: "pod-1" } as any);

    await POST(makePostRequest({ name: "Alpha", leadId: "l1" }));

    expect(vi.mocked(createPod)).toHaveBeenCalledWith({
      name: "Alpha",
      leadId: "l1",
      memberIds: [],
    });
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(createPod).mockRejectedValue(new Error("fail"));

    const res = await POST(makePostRequest({ name: "Pod", leadId: "l1" }));
    expect(res.status).toBe(500);
  });
});

describe("PATCH /api/admin/pods", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await PATCH(makePatchRequest({ podId: "p1", builderId: "b1" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when podId is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await PATCH(makePatchRequest({ builderId: "b1" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when builderId is missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const res = await PATCH(makePatchRequest({ podId: "p1" }));
    expect(res.status).toBe(400);
  });

  it("adds member to pod successfully", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(addToPod).mockResolvedValue(undefined as any);

    const res = await PATCH(makePatchRequest({ podId: "p1", builderId: "b1" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(vi.mocked(addToPod)).toHaveBeenCalledWith("p1", "b1");
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(addToPod).mockRejectedValue(new Error("fail"));

    const res = await PATCH(makePatchRequest({ podId: "p1", builderId: "b1" }));
    expect(res.status).toBe(500);
  });
});
