import { beforeEach, describe, expect, it, vi } from "vitest";

const { clusterSpy, identitySpy } = vi.hoisted(() => ({
  clusterSpy: vi.fn(),
  identitySpy: vi.fn(),
}));

vi.mock("@/lib/rateLimit", () => ({
  enforce: vi.fn().mockResolvedValue(null),
  ipIdentifier: () => "ip:test",
}));

vi.mock("@/services/synthesisService", () => ({
  clusterProjects: clusterSpy,
  isGeminiConfigured: () => true,
  isIdentityConfigured: () => true,
  synthesizeIdentity: identitySpy,
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn() },
}));

import { POST } from "../route";

function request(body: unknown): Request {
  return new Request("http://localhost/api/artifacts/synthesis", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/artifacts/synthesis", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects oversized item content before invoking paid models", async () => {
    const response = await POST(
      request({
        items: [
          {
            id: "item-1",
            type: "url",
            title: "x".repeat(501),
            description: "Real project evidence.",
          },
        ],
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Each item title must be 500 characters or fewer",
    });
    expect(clusterSpy).not.toHaveBeenCalled();
    expect(identitySpy).not.toHaveBeenCalled();
  });
});
