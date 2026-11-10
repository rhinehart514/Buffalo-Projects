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
import {
  jsonRequest,
  routeOperator,
  stubBuildRouteAccess,
} from "@/test/buildRouteAccess";

type Runtime = ReturnType<typeof runtime.createIntelligenceRuntime>;
const refresh = vi.fn<Runtime["refresh"]>();
const access = stubBuildRouteAccess();
// SAFETY: the route only calls refresh on the runtime.
vi.spyOn(runtime, "createIntelligenceRuntime").mockReturnValue({
  refresh,
} as Runtime);
const { POST } = await import("./route");
const url = "https://buffaloprojects.com/api/intelligence/workspace/refresh";
const body = (shadow: boolean) =>
  JSON.stringify({ expectedRevision: 2, intentId: "intent-1", shadow });

beforeEach(() => vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/intelligence/workspace/refresh", () => {
  it("is unavailable while intelligence is disabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    expect((await POST(jsonRequest(url, body(false)))).status).toBe(404);
  });

  it("refreshes an intent for the signed-in builder", async () => {
    refresh.mockResolvedValueOnce({ revision: 3 });
    const response = await POST(jsonRequest(url, body(false)));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ revision: 3 });
    expect(refresh).toHaveBeenCalledWith("builder-1", 2, "intent-1", false);
    expect(access.admin).not.toHaveBeenCalled();
  });

  it("requires operator review for shadow refreshes", async () => {
    expect((await POST(jsonRequest(url, body(true)))).status).toBe(403);
    expect(refresh).not.toHaveBeenCalled();

    access.admin.mockResolvedValueOnce(routeOperator);
    refresh.mockResolvedValueOnce({ revision: 3 });
    expect((await POST(jsonRequest(url, body(true)))).status).toBe(200);
    expect(refresh).toHaveBeenCalledWith("builder-1", 2, "intent-1", true);
  });
});
