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
import * as rateLimit from "@/lib/http/requestRateLimit";

type KnowledgeStore = ReturnType<typeof knowledge.createKnowledgeStore>;
const changes = vi.fn<KnowledgeStore["changes"]>();
const limit = vi
  .spyOn(rateLimit, "enforceApiRateLimit")
  .mockResolvedValue({ allowed: true });
// SAFETY: the route only reads changes from the knowledge store.
vi.spyOn(knowledge, "createKnowledgeStore").mockReturnValue({
  changes,
} as KnowledgeStore);
const { GET } = await import("./route");
const url = "https://buffaloprojects.com/api/intelligence/changes";

beforeEach(() => vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "1"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
afterAll(() => vi.restoreAllMocks());

describe("/api/intelligence/changes", () => {
  it("is unavailable while intelligence is disabled", async () => {
    vi.stubEnv("BUFFALO_INTELLIGENCE_ENABLED", "0");
    expect((await GET(new Request(`${url}?source=jobs`))).status).toBe(404);
    expect(changes).not.toHaveBeenCalled();
  });

  it("rate limits and validates the query", async () => {
    limit.mockResolvedValueOnce({ allowed: false });
    expect((await GET(new Request(`${url}?source=jobs`))).status).toBe(429);
    expect((await GET(new Request(url))).status).toBe(400);
    expect(
      (await GET(new Request(`${url}?source=jobs&before=yesterday`))).status,
    ).toBe(400);
    expect(changes).not.toHaveBeenCalled();
  });

  it("returns source changes and hides store failures", async () => {
    changes.mockResolvedValueOnce({ sourceId: "jobs", changes: [] });
    const before = "2026-09-01T00:00:00.000Z";
    const response = await GET(
      new Request(`${url}?source=jobs&before=${before}`),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      sourceId: "jobs",
      changes: [],
    });
    expect(changes).toHaveBeenCalledWith("jobs", before);

    changes.mockRejectedValueOnce(new Error("firestore down"));
    expect((await GET(new Request(`${url}?source=jobs`))).status).toBe(503);
  });
});
