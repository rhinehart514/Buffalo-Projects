// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { GET } from "./route";

import * as connect from "@/projectRecord/connectors/connect";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

stubBuildRouteAccess();
vi.spyOn(connect, "projectConnections").mockResolvedValue({ connections: [] });

const linksSchema = z.object({
  connectLinks: z.record(z.string(), z.string()),
});

async function links() {
  const response = await GET(
    new Request("https://buffaloprojects.com/api/projects/p1/connections"),
    { params: Promise.resolve({ projectId: "p1" }) },
  );
  return linksSchema.parse(await response.json()).connectLinks;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the links that connect a source", () => {
  it("name Square only once its app's values are both set", async () => {
    vi.stubEnv("SQUARE_APPLICATION_ID", "");
    vi.stubEnv("SQUARE_APPLICATION_SECRET", "");
    expect(Object.keys(await links())).toEqual(["stripe", "plausible"]);

    vi.stubEnv("SQUARE_APPLICATION_ID", "a-made-up-app");
    expect(Object.keys(await links())).toEqual(["stripe", "plausible"]);

    vi.stubEnv("SQUARE_APPLICATION_SECRET", "a-made-up-secret");
    expect((await links())["square"]).toContain("connect=square");
  });
});
