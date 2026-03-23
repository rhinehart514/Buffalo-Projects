import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: vi.fn(),
}));

vi.mock("@/services/acceleratorService", () => ({
  listBuilders: vi.fn(),
  createBuilder: vi.fn(),
}));

import { verifyAdmin } from "@/lib/adminAuth";
import { listBuilders, createBuilder } from "@/services/acceleratorService";
import { GET, POST } from "../../admin/builders/route";

const mockAdmin = { uid: "admin-1", email: "admin@test.com" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/admin/builders", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/admin/builders", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("GET /api/admin/builders", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns builders list", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const builders = [{ uid: "b-1", name: "Alice" }];
    vi.mocked(listBuilders).mockResolvedValue(builders as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual(builders);
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(listBuilders).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to list builders");
  });
});

describe("POST /api/admin/builders", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await POST(
      makePostRequest({
        uid: "u1",
        name: "A",
        email: "a@b.com",
        track: "builder",
        podId: "p1",
      }),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 when required fields are missing", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);

    const missingUid = await POST(
      makePostRequest({
        name: "A",
        email: "a@b.com",
        track: "builder",
        podId: "p1",
      }),
    );
    expect(missingUid.status).toBe(400);

    const missingName = await POST(
      makePostRequest({
        uid: "u1",
        email: "a@b.com",
        track: "builder",
        podId: "p1",
      }),
    );
    expect(missingName.status).toBe(400);

    const missingEmail = await POST(
      makePostRequest({ uid: "u1", name: "A", track: "builder", podId: "p1" }),
    );
    expect(missingEmail.status).toBe(400);

    const missingTrack = await POST(
      makePostRequest({ uid: "u1", name: "A", email: "a@b.com", podId: "p1" }),
    );
    expect(missingTrack.status).toBe(400);

    const missingPodId = await POST(
      makePostRequest({
        uid: "u1",
        name: "A",
        email: "a@b.com",
        track: "builder",
      }),
    );
    expect(missingPodId.status).toBe(400);
  });

  it("creates builder and returns 201", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const builder = { uid: "u1", name: "Alice" };
    vi.mocked(createBuilder).mockResolvedValue(builder as any);

    const res = await POST(
      makePostRequest({
        uid: "u1",
        name: "Alice",
        email: "a@b.com",
        track: "builder",
        podId: "p1",
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual(builder);
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    vi.mocked(createBuilder).mockRejectedValue(new Error("fail"));

    const res = await POST(
      makePostRequest({
        uid: "u1",
        name: "Alice",
        email: "a@b.com",
        track: "builder",
        podId: "p1",
      }),
    );
    expect(res.status).toBe(500);
  });
});
