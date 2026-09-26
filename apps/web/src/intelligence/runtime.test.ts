// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { JEV_MODEL } from "./providers/jev";
import { createIntelligenceRuntime } from "./runtime";
import { fixtureInput, fixtureReader, fixtureTime } from "./tests/fixtures";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("intelligence runtime judgment activation", () => {
  it("keeps ordinary public discovery local when MCP ranking is configured", async () => {
    vi.stubEnv("TYPESAFE_API_KEY", "synthetic-key");
    vi.stubEnv("BUFFALO_JEV_ALLOWED_SOURCE_IDS", "fixture-source");
    vi.stubEnv("BUFFALO_JEV_MCP_RANKING_ENABLED", "1");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const runtime = createIntelligenceRuntime({
      reader: fixtureReader(),
      now: () => fixtureTime,
    });

    const result = await runtime.discover({
      ...fixtureInput,
      allowExternalProcessing: true,
    });

    expect(result.mode).toBe("baseline");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("lets discover_buffalo apply the bounded internal ranker", async () => {
    vi.stubEnv("TYPESAFE_API_KEY", "synthetic-key");
    vi.stubEnv("BUFFALO_JEV_ALLOWED_SOURCE_IDS", "fixture-source");
    vi.stubEnv("BUFFALO_JEV_MCP_RANKING_ENABLED", "1");
    const fetcher = vi.fn(async () => {
      const answers = Object.fromEntries(
        [0, 1, 2].flatMap((index) =>
          ["relevance", "actionable", "interruption"].map((axis) => [
            `c${index}_${axis}`,
            { type: "noul", noul: axis === "relevance" ? 0.9 : 0.8 },
          ]),
        ),
      );
      return Response.json({
        model: JEV_MODEL,
        answers,
        usage: { input_tokens: 120, output_tokens: 24 },
      });
    });
    vi.stubGlobal("fetch", fetcher);
    const runtime = createIntelligenceRuntime({
      reader: fixtureReader(),
      now: () => fixtureTime,
    });

    const result = await runtime.discover(
      { ...fixtureInput, allowExternalProcessing: true },
      { judgment: "mcp_rank" },
    );

    expect(result.mode).toBe("typesafe");
    expect(result.provider.calls).toBe(1);
    expect(result.matches[0]?.rankingMethod).toBe("typesafe");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
