import { describe, expect, it } from "vitest";

import { createGetSpace } from "./handler";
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

  it("returns 400 for malformed URI encoding", async () => {
    const response = await createGetSpace(async () => null)(
      new Request("https://buffaloprojects.com/api/spaces/invalid"),
      { params: Promise.resolve({ idOrSlug: "%E0%A4%A" }) },
    );
    expect(response.status).toBe(400);
  });

  it("returns only the published projection supplied by the Space index", async () => {
    const getSpace = createGetSpace(async () => ({
      schemaVersion: 1,
      projectionVersion: "1.0.0",
      id: "space:active",
      slug: "active",
      displayName: "Active Space",
    }));

    const response = await getSpace(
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
