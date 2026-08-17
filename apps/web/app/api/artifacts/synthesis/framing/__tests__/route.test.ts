import { beforeEach, describe, expect, it, vi } from "vitest";

const { frameSpy } = vi.hoisted(() => ({ frameSpy: vi.fn() }));

vi.mock("@/lib/rateLimit", () => ({
  enforce: vi.fn().mockResolvedValue(null),
  ipIdentifier: () => "ip:test",
}));

vi.mock("@/services/synthesisService", () => ({
  frameProject: frameSpy,
  isGeminiConfigured: () => true,
}));

vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn() },
}));

import { POST } from "../route";

function request(body: unknown): Request {
  return new Request("http://localhost/api/artifacts/synthesis/framing", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/artifacts/synthesis/framing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects oversized item content before invoking the paid model", async () => {
    const response = await POST(
      request({
        project: {
          id: "project-1",
          title: "Project",
          sourceItemIds: ["item-1"],
        },
        items: [
          {
            id: "item-1",
            type: "url",
            title: "x".repeat(501),
          },
        ],
      }),
    );

    expect(response.status).toBe(400);
    expect(frameSpy).not.toHaveBeenCalled();
  });
});
