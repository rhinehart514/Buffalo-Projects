import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockFetch, mockLookup } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockLookup: vi.fn(),
}));

vi.mock("node:dns/promises", () => ({
  default: { lookup: mockLookup },
  lookup: mockLookup,
}));

vi.mock("@/lib/http/pinnedHttpFetch", () => ({
  fetchPinnedHttp: mockFetch,
}));

vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: vi.fn().mockResolvedValue({ uid: "builder-1" }),
}));

vi.mock("@/lib/http/rateLimit", () => ({
  enforce: vi.fn().mockResolvedValue(null),
  ipIdentifier: vi.fn().mockReturnValue("test-ip"),
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn() },
}));

import { POST } from "../route";

import { verifyBuilderSubject } from "@/builders/requestAuth";

const originalFetch = global.fetch;

function request(input: string): Request {
  return new Request("https://buffaloprojects.com/api/artifacts/parse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input }),
  });
}

describe("POST /api/artifacts/parse", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    mockLookup.mockReset();
    mockLookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    global.fetch = mockFetch;
  });

  it("requires an authenticated Builder before parsing", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValueOnce(null);

    const response = await POST(request("https://example.com"));

    expect(response.status).toBe(401);
    expect(mockLookup).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("returns a URL-derived artifact without fetching private destinations", async () => {
    const response = await POST(
      request("http://169.254.169.254/latest/meta-data"),
    );
    const body = (await response.json()) as {
      artifact?: { title?: string; enriched?: boolean };
    };

    expect(response.status).toBe(200);
    expect(body.artifact?.title).toBe("meta data (169.254.169.254)");
    expect(body.artifact?.enriched).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("validates a redirect before the parser follows it", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 302,
      headers: new Headers({
        location: "http://127.0.0.1:8080/admin",
      }),
    });

    const response = await POST(request("https://example.com/start"));
    const body = (await response.json()) as {
      artifact?: { title?: string; enriched?: boolean };
    };

    expect(response.status).toBe(200);
    expect(body.artifact?.title).toBe("start (example.com)");
    expect(body.artifact?.enriched).toBe(false);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(
      "https://example.com/start",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("returns an un-enriched artifact for an oversized response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () =>
        `${"x".repeat(1_000_001)}<title>Should not be used</title>`,
    });

    const response = await POST(request("https://example.com/page"));
    const body = (await response.json()) as {
      artifact?: { title?: string; enriched?: boolean };
    };

    expect(response.status).toBe(200);
    expect(body.artifact?.title).toBe("page (example.com)");
    expect(body.artifact?.enriched).toBe(false);
  });
});
