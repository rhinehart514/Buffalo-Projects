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
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

type Runtime = ReturnType<typeof runtime.createIntelligenceRuntime>;
const view = vi.fn<Runtime["view"]>();
const command = vi.fn<Runtime["command"]>();
const access = stubBuildRouteAccess();
// SAFETY: the route only calls view and command on the runtime.
vi.spyOn(runtime, "createIntelligenceRuntime").mockReturnValue({
  view,
  command,
} as Runtime);
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/intelligence/workspace";
const clear = JSON.stringify({ action: "clear", expectedRevision: 4 });

beforeEach(() => vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/intelligence/workspace", () => {
  it("is unavailable while intelligence is disabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    expect((await GET(new Request(url))).status).toBe(404);
    expect((await POST(jsonRequest(url, clear))).status).toBe(404);
    expect(access.subject).not.toHaveBeenCalled();
  });

  it("requires a builder session", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);
    expect(view).not.toHaveBeenCalled();
  });

  it("returns the private workspace view", async () => {
    view.mockResolvedValueOnce({ items: [] });
    const response = await GET(new Request(url));
    await expect(response.json()).resolves.toEqual({ items: [] });
    expect(view).toHaveBeenCalledWith("builder-1");
  });

  it("applies valid commands and rejects invalid ones", async () => {
    command.mockResolvedValueOnce({ revision: 5 });
    const response = await POST(jsonRequest(url, clear));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      workspace: { revision: 5 },
    });
    expect(command).toHaveBeenCalledWith("builder-1", {
      action: "clear",
      expectedRevision: 4,
    });

    const invalid = JSON.stringify({ action: "clear", expectedRevision: -1 });
    expect((await POST(jsonRequest(url, invalid))).status).toBe(400);
  });
});
