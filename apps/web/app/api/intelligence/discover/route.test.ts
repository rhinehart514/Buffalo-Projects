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
import * as rateLimit from "@/lib/http/requestRateLimit";
import { jsonRequest } from "@/test/buildRouteAccess";

type Runtime = ReturnType<typeof runtime.createIntelligenceRuntime>;
const discover = vi.fn<Runtime["discover"]>();
const limit = vi
  .spyOn(rateLimit, "enforceApiRateLimit")
  .mockResolvedValue({ allowed: true });
// SAFETY: the route only calls discover on the runtime.
vi.spyOn(runtime, "createIntelligenceRuntime").mockReturnValue({
  discover,
} as Runtime);
const { POST } = await import("./route");
const url = "https://buffaloprojects.com/api/intelligence/discover";
const body = JSON.stringify({ request: "hardware grants", limit: 3 });

beforeEach(() => vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/intelligence/discover", () => {
  it("is unavailable while intelligence is disabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    expect((await POST(jsonRequest(url, body))).status).toBe(404);
  });

  it("rate limits and rejects malformed bodies", async () => {
    limit.mockResolvedValueOnce({ allowed: false });
    expect((await POST(jsonRequest(url, body))).status).toBe(429);
    expect((await POST(jsonRequest(url, "{"))).status).toBe(400);
    expect(discover).not.toHaveBeenCalled();
  });

  it("returns public discovery results", async () => {
    discover.mockResolvedValueOnce({ matches: [] });
    const response = await POST(jsonRequest(url, body));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ matches: [] });
    expect(discover).toHaveBeenCalledWith(
      expect.objectContaining({ request: "hardware grants", limit: 3 }),
    );
  });
});
