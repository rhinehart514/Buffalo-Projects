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

import * as gateway from "@/intelligence/gateway";
import * as runtime from "@/intelligence/runtime";
import * as rateLimit from "@/lib/http/requestRateLimit";
import { jsonRequest } from "@/test/buildRouteAccess";

type Runtime = ReturnType<typeof runtime.createIntelligenceRuntime>;
const discover = vi.fn<Runtime["discover"]>();
vi.spyOn(rateLimit, "enforceApiRateLimit").mockResolvedValue({ allowed: true });
// SAFETY: the route only calls discover on the runtime.
vi.spyOn(runtime, "createIntelligenceRuntime").mockReturnValue({
  discover,
} as Runtime);
const answer = vi.spyOn(gateway, "answerWithGateway");
const { POST } = await import("./route");
const url = "https://buffaloprojects.com/api/intelligence/chat";
const body = JSON.stringify({ request: "robotics mentors" });

beforeEach(() => vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/intelligence/chat", () => {
  it("is unavailable while intelligence is disabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    expect((await POST(jsonRequest(url, body))).status).toBe(404);
  });

  it("rejects invalid discovery requests", async () => {
    expect(
      (await POST(jsonRequest(url, JSON.stringify({ request: "x" })))).status,
    ).toBe(400);
    expect(discover).not.toHaveBeenCalled();
  });

  it("answers over the discovery result", async () => {
    discover.mockResolvedValueOnce({ matches: [] });
    answer.mockResolvedValueOnce({ answer: "No matches yet", matches: [] });
    const response = await POST(jsonRequest(url, body));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      answer: "No matches yet",
      matches: [],
    });
    expect(discover).toHaveBeenCalledWith(
      expect.objectContaining({ request: "robotics mentors", limit: 8 }),
    );
    expect(answer).toHaveBeenCalledWith("robotics mentors", { matches: [] });
  });

  it("hides discovery failures", async () => {
    discover.mockRejectedValueOnce(new Error("reader down"));
    expect((await POST(jsonRequest(url, body))).status).toBe(503);
  });
});
