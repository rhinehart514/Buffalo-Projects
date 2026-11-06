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

type Runtime = ReturnType<typeof runtime.createIntelligenceRuntime>;
const inspect = vi.fn<Runtime["inspect"]>();
vi.spyOn(rateLimit, "enforceApiRateLimit").mockResolvedValue({ allowed: true });
// SAFETY: the route only calls inspect on the runtime.
vi.spyOn(runtime, "createIntelligenceRuntime").mockReturnValue({
  inspect,
} as Runtime);
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/intelligence/context";

beforeEach(() => vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/intelligence/context", () => {
  it("is unavailable while intelligence is disabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    expect((await GET(new Request(`${url}?id=job-1`))).status).toBe(404);
  });

  it("requires a valid record id", async () => {
    expect((await GET(new Request(url))).status).toBe(400);
    expect((await GET(new Request(`${url}?id=bad%20id`))).status).toBe(400);
    expect(inspect).not.toHaveBeenCalled();
  });

  it("inspects the record context with the default limit", async () => {
    inspect.mockResolvedValueOnce({ record: null, related: [] });
    const response = await GET(new Request(`${url}?id=job-1`));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      record: null,
      related: [],
    });
    expect(inspect).toHaveBeenCalledWith({ id: "job-1", limit: 6 });
  });
});
