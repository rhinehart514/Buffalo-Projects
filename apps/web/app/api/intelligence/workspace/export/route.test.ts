// @vitest-environment node
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import * as runtime from "@/intelligence/runtime";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

type Runtime = ReturnType<typeof runtime.createIntelligenceRuntime>;
const exportWorkspace = vi.fn<Runtime["export"]>();
const access = stubBuildRouteAccess();
// SAFETY: the route only calls export on the runtime.
vi.spyOn(runtime, "createIntelligenceRuntime").mockReturnValue({
  export: exportWorkspace,
} as Runtime);
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/intelligence/workspace/export";

beforeEach(() => vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/intelligence/workspace/export", () => {
  it("is unavailable while intelligence is disabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    expect((await GET(new Request(url))).status).toBe(404);
  });

  it("requires a builder session", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect(exportWorkspace).not.toHaveBeenCalled();
  });

  it("exports the caller's private workspace", async () => {
    exportWorkspace.mockResolvedValueOnce({
      exportedAt: "2026-09-26T00:00:00.000Z",
    });
    const response = await GET(new Request(url));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      exportedAt: "2026-09-26T00:00:00.000Z",
    });
    expect(exportWorkspace).toHaveBeenCalledWith("builder-1");
  });
});
