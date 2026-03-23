import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/emailTransport", () => ({
  transporter: { sendMail: vi.fn().mockResolvedValue(undefined) },
  SMTP_FROM: "test@test.com",
}));

const { mockAdd, mockCollection } = vi.hoisted(() => {
  const mockAdd = vi.fn().mockResolvedValue({ id: "mentor-1" });
  const mockCollection = vi.fn().mockReturnValue({ add: mockAdd });
  return { mockAdd, mockCollection };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn().mockReturnValue("SERVER_TIMESTAMP"),
    arrayUnion: vi.fn(),
    arrayRemove: vi.fn(),
  },
}));

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { POST } from "../route";

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/mentor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/mentor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
    mockAdd.mockResolvedValue({ id: "mentor-1" });
  });

  it("returns rate limit response when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Rate limited" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    } as any);

    const res = await POST(
      makePostRequest({ name: "Jane", email: "j@test.com" }),
    );
    expect(res.status).toBe(429);
  });

  it("returns 400 when name is missing", async () => {
    const res = await POST(makePostRequest({ email: "j@test.com" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Name is required");
  });

  it("returns 400 when name is empty string", async () => {
    const res = await POST(
      makePostRequest({ name: "   ", email: "j@test.com" }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when email is missing", async () => {
    const res = await POST(makePostRequest({ name: "Jane" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Valid email is required");
  });

  it("returns 400 when email is invalid", async () => {
    const res = await POST(
      makePostRequest({ name: "Jane", email: "notanemail" }),
    );
    expect(res.status).toBe(400);
  });

  it("creates mentor signup and returns 201", async () => {
    const res = await POST(
      makePostRequest({
        name: "  Jane Doe  ",
        email: "  JANE@Test.COM  ",
        linkedin: "  https://linkedin.com/in/jane  ",
        expertise: "  Design  ",
        sessionTypes: ["mentoring", "workshops"],
        notes: "  Available weekends  ",
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.id).toBe("mentor-1");
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Jane Doe",
        email: "jane@test.com",
        linkedin: "https://linkedin.com/in/jane",
        expertise: "Design",
        contributionTypes: ["mentoring", "workshops"],
        notes: "Available weekends",
        status: "pending",
      }),
    );
  });

  it("handles missing optional fields gracefully", async () => {
    const res = await POST(
      makePostRequest({ name: "Jane", email: "j@test.com" }),
    );

    expect(res.status).toBe(201);
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        linkedin: "",
        expertise: "",
        contributionTypes: [],
        notes: "",
      }),
    );
  });

  it("filters non-string sessionTypes", async () => {
    await POST(
      makePostRequest({
        name: "Jane",
        email: "j@test.com",
        sessionTypes: ["mentoring", 123, null, "workshops"],
      }),
    );

    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        contributionTypes: ["mentoring", "workshops"],
      }),
    );
  });

  it("returns 500 when Firestore throws", async () => {
    mockAdd.mockRejectedValue(new Error("DB error"));
    const res = await POST(
      makePostRequest({ name: "Jane", email: "j@test.com" }),
    );
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to submit");
  });
});
