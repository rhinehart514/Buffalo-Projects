import { describe, expect, it, vi } from "vitest";

import { createPublicMapObjectHandler } from "./handler";

const projection = {
  contractVersion: "1.0.0",
  id: "public.object-inspector",
  kind: "object-inspector",
  version: "1.0.0",
  generatedAt: "2026-08-31T12:00:00.000Z",
  scope: { kind: "public" },
  evidence: [
    {
      sourceId: "source:event",
      observedAt: "2026-08-31T11:00:00.000Z",
    },
  ],
  data: { item: { id: "event:build-night", title: "Build night" } },
} as const;

describe("GET /api/map/objects/[itemId]", () => {
  it("returns one cacheable public Object Inspector projection", async () => {
    const getProjection = vi.fn(() => projection);
    const GET = createPublicMapObjectHandler({ getProjection });
    const response = await GET("event:build-night");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(projection);
    expect(getProjection).toHaveBeenCalledWith("event:build-night");
    expect(response.headers.get("Cache-Control")).toContain("public");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("does not reveal unpublished or malformed identities", async () => {
    const getProjection = vi.fn(() => null);
    const GET = createPublicMapObjectHandler({ getProjection });

    expect((await GET("event:not-published")).status).toBe(404);
    expect((await GET("x".repeat(241))).status).toBe(400);
    expect(getProjection).toHaveBeenCalledTimes(1);
  });
});
