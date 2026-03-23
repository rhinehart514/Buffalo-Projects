import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilder: vi.fn(),
  getPod: vi.fn(),
  listBuildersByPod: vi.fn(),
  getPodMilestones: vi.fn(),
}));

import { verifyAuth } from "@/lib/auth";
import {
  getBuilder,
  getPod,
  listBuildersByPod,
  getPodMilestones,
} from "@/services/acceleratorService";
import { GET } from "../route";

const mockUser = { uid: "user-1" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/pod", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

describe("GET /api/pod", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns null pod when builder has no podId", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      podId: null,
    } as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.pod).toBeNull();
    expect(data.members).toEqual([]);
    expect(data.milestones).toEqual([]);
  });

  it("returns null pod when builder does not exist", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.pod).toBeNull();
  });

  it("returns pod data with email stripped from members", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      podId: "pod-1",
    } as any);
    vi.mocked(getPod).mockResolvedValue({ id: "pod-1", name: "Alpha" } as any);
    vi.mocked(listBuildersByPod).mockResolvedValue([
      { uid: "u1", name: "Alice", email: "alice@test.com" },
      { uid: "u2", name: "Bob", email: "bob@test.com" },
    ] as any);
    vi.mocked(getPodMilestones).mockResolvedValue([
      { id: "m1", week: 1 },
    ] as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.pod).toEqual({ id: "pod-1", name: "Alpha" });
    expect(data.members).toHaveLength(2);
    expect(data.members[0].email).toBeUndefined();
    expect(data.members[0].name).toBe("Alice");
    expect(data.milestones).toHaveLength(1);
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to fetch pod data");
  });
});
