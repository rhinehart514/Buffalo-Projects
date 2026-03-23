import { describe, it, expect, vi, beforeEach } from "vitest";

// Use vi.hoisted so mock variables are available in hoisted vi.mock factories
const { mockAdd, mockCollection } = vi.hoisted(() => {
  const mockAdd = vi.fn().mockResolvedValue({ id: "app-123" });
  const mockCollection = vi.fn().mockReturnValue({ add: mockAdd });
  return { mockAdd, mockCollection };
});

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/emailTransport", () => ({
  transporter: { sendMail: vi.fn().mockResolvedValue(undefined) },
  SMTP_FROM: "test@buffaloprojects.com",
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn(() => ({ _type: "serverTimestamp" })),
  },
}));

import { POST } from "../route";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { transporter } from "@/services/emailTransport";

function makeRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validBuilder = {
  name: "Jane Doe",
  email: "jane@example.com",
  track: "builder",
  whatToBuild: "A community platform",
  whyBuffaloProjects: "I want to grow",
  preferredDays: ["Monday", "Wednesday"],
};

const validOperator = {
  name: "John Smith",
  email: "john@example.com",
  track: "operator",
  startupStatus: "Working on operations for a startup",
  whyBuffaloProjects: "I want to contribute",
  preferredDays: ["Tuesday"],
};

describe("POST /api/apply", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdd.mockResolvedValue({ id: "app-123" });
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
  });

  // ── Happy paths ──────────────────────────────────────────────────

  it("creates a builder track application and returns 201", async () => {
    const res = await POST(makeRequest(validBuilder));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.id).toBe("app-123");
    expect(mockCollection).toHaveBeenCalledWith("applications");
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Jane Doe",
        email: "jane@example.com",
        track: "builder",
        whatToBuild: "A community platform",
        status: "pending",
      }),
    );
  });

  it("creates an operator track application and returns 201", async () => {
    const res = await POST(makeRequest(validOperator));
    expect(res.status).toBe(201);

    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        track: "operator",
        startupStatus: "Working on operations for a startup",
      }),
    );
  });

  it("sends a confirmation email after successful submission", async () => {
    await POST(makeRequest(validBuilder));
    // Email is fire-and-forget (.catch), wait a tick for the promise to resolve
    await new Promise((r) => setTimeout(r, 0));

    expect(vi.mocked(transporter.sendMail)).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "jane@example.com",
        subject: "Got your application — Buffalo Projects",
      }),
    );
  });

  it("trims and lowercases email", async () => {
    const res = await POST(
      makeRequest({ ...validBuilder, email: "  JANE@Example.COM  " }),
    );
    expect(res.status).toBe(201);

    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({ email: "jane@example.com" }),
    );
  });

  it("trims name and optional fields", async () => {
    await POST(
      makeRequest({
        ...validBuilder,
        name: "  Jane Doe  ",
        school: "  UB  ",
        heardAbout: "  Twitter  ",
      }),
    );

    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Jane Doe",
        school: "UB",
        heardAbout: "Twitter",
      }),
    );
  });

  it("uses default diagnostics when not provided", async () => {
    await POST(makeRequest(validBuilder));

    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        diagnostics: {
          hasIdea: null,
          talkedToUsers: null,
          hasProduct: null,
          hasRealUsers: null,
        },
      }),
    );
  });

  it("filters non-string entries from preferredDays", async () => {
    await POST(
      makeRequest({
        ...validBuilder,
        preferredDays: ["Monday", 123, null, "Wednesday"],
      }),
    );

    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        preferredDays: ["Monday", "Wednesday"],
      }),
    );
  });

  // ── Validation errors ────────────────────────────────────────────

  it("returns 400 when name is missing", async () => {
    const { name: _, ...body } = validBuilder;
    const res = await POST(makeRequest(body));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Name is required");
  });

  it("returns 400 when name is empty string", async () => {
    const res = await POST(makeRequest({ ...validBuilder, name: "   " }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when email is missing", async () => {
    const { email: _, ...body } = validBuilder;
    const res = await POST(makeRequest(body));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Valid email is required");
  });

  it("returns 400 when email has no @", async () => {
    const res = await POST(
      makeRequest({ ...validBuilder, email: "notanemail" }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Valid email is required");
  });

  it("returns 400 for invalid track", async () => {
    const res = await POST(makeRequest({ ...validBuilder, track: "invalid" }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Track is required");
  });

  it("returns 400 when builder track is missing whatToBuild", async () => {
    const { whatToBuild: _, ...body } = validBuilder;
    const res = await POST(makeRequest(body));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Please tell us what you want to build");
  });

  it("returns 400 when operator track is missing startupStatus", async () => {
    const { startupStatus: _, ...body } = validOperator;
    const res = await POST(makeRequest(body));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Please tell us about your interests");
  });

  it("returns 400 when whyBuffaloProjects is missing", async () => {
    const { whyBuffaloProjects: _, ...body } = validBuilder;
    const res = await POST(makeRequest(body));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Please tell us why you want to join");
  });

  it("returns 400 when preferredDays is empty array", async () => {
    const res = await POST(makeRequest({ ...validBuilder, preferredDays: [] }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Please select at least one preferred day");
  });

  it("returns 400 when preferredDays is missing", async () => {
    const { preferredDays: _, ...body } = validBuilder;
    const res = await POST(makeRequest(body));
    expect(res.status).toBe(400);
  });

  // ── Rate limiting ────────────────────────────────────────────────

  it("returns 429 when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Too many requests" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    });

    const res = await POST(makeRequest(validBuilder));
    expect(res.status).toBe(429);
  });

  // ── Error handling ───────────────────────────────────────────────

  it("returns 500 when Firestore write fails", async () => {
    mockAdd.mockRejectedValueOnce(new Error("Firestore down"));

    const res = await POST(makeRequest(validBuilder));
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.error).toBe("Failed to submit application");
  });
});
