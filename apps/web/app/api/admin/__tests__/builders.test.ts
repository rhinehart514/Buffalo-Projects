import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: vi.fn(),
}));

vi.mock("@/services/domainService", () => ({
  listBuilders: vi.fn(),
  createBuilder: vi.fn(),
}));

import { verifyAdmin } from "@/lib/adminAuth";
import { listBuilders, createBuilder } from "@/services/domainService";
import type { Builder } from "@/types/domain";
import { GET, POST } from "../../admin/builders/route";

const mockAdmin: NonNullable<Awaited<ReturnType<typeof verifyAdmin>>> = {
  aud: "test-project",
  auth_time: 0,
  email: "admin@test.com",
  exp: 1,
  firebase: { identities: {}, sign_in_provider: "password" },
  iat: 0,
  iss: "https://securetoken.google.com/test-project",
  sub: "admin-1",
  uid: "admin-1",
};

const mockBuilder: Builder = {
  createdAt: new Date(0),
  email: "alice@example.com",
  handle: "alice",
  lastActiveAt: new Date(0),
  mode: "solo",
  name: "Alice",
  privacy: "private",
  role: "builder",
  tags: [],
  track: "builder",
  uid: "b-1",
};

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
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin);
    const builders = [mockBuilder];
    vi.mocked(listBuilders).mockResolvedValue(builders);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual([
      {
        ...mockBuilder,
        createdAt: "1970-01-01T00:00:00.000Z",
        lastActiveAt: "1970-01-01T00:00:00.000Z",
      },
    ]);
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin);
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
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin);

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
      makePostRequest({ uid: "u1", name: "A", email: "a@b.com" }),
    );
    expect(missingTrack.status).toBe(400);
  });

  it("rejects malformed, out-of-range, and unknown fields before persistence", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin);

    const invalidEmail = await POST(
      makePostRequest({
        uid: "u1",
        name: "Alice",
        email: "not-an-email",
        track: "builder",
      }),
    );
    expect(invalidEmail.status).toBe(400);

    const invalidEnum = await POST(
      makePostRequest({
        uid: "u1",
        name: "Alice",
        email: "a@b.com",
        track: "unknown",
      }),
    );
    expect(invalidEnum.status).toBe(400);

    const unknownField = await POST(
      makePostRequest({
        uid: "u1",
        name: "Alice",
        email: "a@b.com",
        track: "builder",
        apiKeyHash: "should-not-be-accepted",
      }),
    );
    expect(unknownField.status).toBe(400);

    const oversizedName = await POST(
      makePostRequest({
        uid: "u1",
        name: "A".repeat(121),
        email: "a@b.com",
        track: "builder",
      }),
    );
    expect(oversizedName.status).toBe(400);
    expect(createBuilder).not.toHaveBeenCalled();
  });

  it("creates builder and returns 201", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin);
    const builder = { ...mockBuilder, uid: "u1" };
    vi.mocked(createBuilder).mockResolvedValue(builder);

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
    expect(data).toEqual({
      ...builder,
      createdAt: "1970-01-01T00:00:00.000Z",
      lastActiveAt: "1970-01-01T00:00:00.000Z",
    });
    expect(createBuilder).toHaveBeenCalledWith({
      uid: "u1",
      name: "Alice",
      email: "a@b.com",
      track: "builder",
      podId: "p1",
    });
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin);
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
