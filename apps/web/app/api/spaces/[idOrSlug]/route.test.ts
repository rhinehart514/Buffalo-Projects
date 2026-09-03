import { describe, expect, it, vi } from "vitest";

import { GET } from "./route";

describe("GET /api/spaces/[idOrSlug]", () => {
  it("does not expose the planned 469 compatibility record as a published API Space", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/spaces/469-franklin"),
      {
        params: Promise.resolve({ idOrSlug: "469-franklin" }),
      },
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Space not found" });
  });

  it("returns only the published projection supplied by the Space index", async () => {
    vi.resetModules();
    vi.doMock("@/spaces/publicResolver", () => ({
      resolvePublicSpaceProjection: vi.fn().mockResolvedValue({
        schemaVersion: 1,
        projectionVersion: "1.0.0",
        id: "space:active",
        slug: "active",
        displayName: "Active Space",
      }),
    }));
    const { GET: mockedGET } = await import("./route");

    const response = await mockedGET(
      new Request("https://buffaloprojects.com/api/spaces/active"),
      { params: Promise.resolve({ idOrSlug: "active" }) },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      space: {
        schemaVersion: 1,
        projectionVersion: "1.0.0",
        id: "space:active",
        slug: "active",
        displayName: "Active Space",
      },
    });
  });
});
