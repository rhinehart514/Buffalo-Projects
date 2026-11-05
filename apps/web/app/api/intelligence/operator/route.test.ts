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

import * as knowledge from "@/intelligence/knowledgeStore";
import * as runtime from "@/intelligence/runtime";
import * as sources from "@/intelligence/sources";
import {
  jsonRequest,
  routeOperator,
  stubBuildRouteAccess,
} from "@/test/buildRouteAccess";

type KnowledgeStore = ReturnType<typeof knowledge.createKnowledgeStore>;
type CorpusReader = ReturnType<typeof sources.createPublicCorpusReader>;
const health = vi
  .fn<KnowledgeStore["health"]>()
  .mockResolvedValue({ sources: [], truncated: false });
const read = vi
  .fn<CorpusReader["read"]>()
  .mockResolvedValue({ records: [], coverage: [] });
const access = stubBuildRouteAccess();
// SAFETY: the route only reads health from the knowledge store.
vi.spyOn(knowledge, "createKnowledgeStore").mockReturnValue({
  health,
} as KnowledgeStore);
// SAFETY: the route only reads coverage from the corpus reader.
vi.spyOn(sources, "createPublicCorpusReader").mockReturnValue({
  read,
} as CorpusReader);
const refreshKnowledge = vi
  .spyOn(knowledge, "refreshKnowledge")
  .mockResolvedValue({ dryRun: true, sources: [] });
const runDueWatches = vi.spyOn(runtime, "runDueWatches").mockResolvedValue({
  scanned: 0,
  completed: 0,
  failed: 0,
  limit: 5,
  delivery: "private_in_app_only",
  paidCalls: 0,
});
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/intelligence/operator";

beforeEach(() => {
  vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1");
  access.admin.mockResolvedValue(routeOperator);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/intelligence/operator", () => {
  it("is unavailable while intelligence is disabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    expect((await GET(new Request(url))).status).toBe(404);
  });

  it("requires operator access", async () => {
    access.admin.mockResolvedValue(null);
    expect((await GET(new Request(url))).status).toBe(403);
    const run = JSON.stringify({ action: "run_watches" });
    expect((await POST(jsonRequest(url, run))).status).toBe(403);
    expect(health).not.toHaveBeenCalled();
    expect(runDueWatches).not.toHaveBeenCalled();
  });

  it("reports source health, coverage and model flags", async () => {
    vi.stubEnv("BUFFALO_JEV_SHADOW_ENABLED", "1");
    const response = await GET(new Request(url));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      health: { sources: [], truncated: false },
      coverage: [],
      shadowEnabled: true,
      modelRankingEnabled: false,
      externalDeliveryEnabled: false,
    });
  });

  it("dispatches refresh and watch commands", async () => {
    const refresh = JSON.stringify({ action: "refresh_sources" });
    await expect(
      (await POST(jsonRequest(url, refresh))).json(),
    ).resolves.toEqual({
      dryRun: true,
      sources: [],
    });
    expect(refreshKnowledge).toHaveBeenCalledWith(true);

    const run = JSON.stringify({ action: "run_watches" });
    expect((await POST(jsonRequest(url, run))).status).toBe(200);
    expect(runDueWatches).toHaveBeenCalledOnce();

    const unknown = JSON.stringify({ action: "delete_everything" });
    expect((await POST(jsonRequest(url, unknown))).status).toBe(400);
  });
});
