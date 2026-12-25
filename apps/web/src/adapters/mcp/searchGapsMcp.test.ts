// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { describePublicMcp } from "./manifest";
import { createPublicMcpServer } from "./publicServer";
import { SEARCH_GAPS_TOOL } from "./searchGapsMcp";
import { PUBLIC_MCP_TOOLS } from "./serverCard";

import { GET } from "../../../app/api/search-gaps/route";
import sitemap from "../../../app/sitemap";

import { agentSearches } from "@/demand/agentSearches";
import { DEMAND_REPORT_PATH } from "@/demand/aggregate";
import type { DemandReport } from "@/demand/contracts";
import { OTHER_TERM } from "@/demand/lookedFor";
import {
  SEARCH_GAPS_PATH,
  SearchGapsSchema,
  searchGapsOptions,
} from "@/demand/publicGaps";
import { adminDb } from "@/services/firebaseAdmin";
import { signedInMcp } from "@/test/signedInMcp";

const report: DemandReport = {
  generatedAt: "2026-12-25T12:00:00.000Z",
  since: "2026-11-28",
  until: "2026-12-25",
  searches: 0,
  shapes: 0,
  classifier: "none",
  intents: [],
  gaps: [],
  zeroResultQueries: [],
  lookedFor: ["job" as const, "event" as const].map((kind) => ({
    kind,
    site: 60,
    agent: 10,
    none: 33,
    few: 0,
    terms: [
      {
        id: `${kind}-topic`,
        label: `A ${kind} topic`,
        none: 33,
        few: 0,
        site: 30,
        agent: 3,
        days: 12,
      },
    ],
  })),
};

function stored(data: DemandReport | undefined) {
  const doc = vi.fn(() => ({ get: async () => ({ data: () => data }) }));
  Object.defineProperty(adminDb, "doc", { configurable: true, value: doc });
  return doc;
}

afterEach(() => {
  vi.unstubAllEnvs();
  Reflect.deleteProperty(adminDb, "doc");
});

const envelope = z.object({
  result: z
    .object({
      tools: z.array(z.object({ name: z.string() })).optional(),
      isError: z.boolean().optional(),
      structuredContent: z.unknown().optional(),
    })
    .optional(),
  error: z.object({ message: z.string() }).optional(),
});

async function rpc(
  method: string,
  params: { name?: string; arguments?: { kind?: string } },
) {
  const response = await signedInMcp(
    new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
  return envelope.parse(await response.json());
}

const toolNames = async () =>
  (await rpc("tools/list", {})).result?.tools?.map(({ name }) => name) ?? [];

describe("list_search_gaps", () => {
  it("doesn't exist anywhere while its gate is off", async () => {
    vi.stubEnv("SEARCH_GAPS_OPEN", "");
    const doc = stored(report);

    const names = await toolNames();
    expect(names).toContain("search_jobs");
    expect(names).not.toContain(SEARCH_GAPS_TOOL);
    expect(PUBLIC_MCP_TOOLS).not.toContain(SEARCH_GAPS_TOOL);
    const manifest = await describePublicMcp(() =>
      createPublicMcpServer({ searchGaps: searchGapsOptions() }),
    );
    expect(JSON.stringify(manifest)).not.toContain(SEARCH_GAPS_TOOL);

    const called = await rpc("tools/call", {
      name: SEARCH_GAPS_TOOL,
      arguments: {},
    });
    expect(called.error ?? called.result?.isError).toBeTruthy();

    const response = await GET();
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Not found" });
    expect(JSON.stringify(await sitemap())).not.toContain("search-gaps");
    expect(doc).not.toHaveBeenCalled();
  });

  it("reads the same topics as the API once it's open", async () => {
    vi.stubEnv("SEARCH_GAPS_OPEN", "1");
    const doc = stored(report);

    expect(await toolNames()).toContain(SEARCH_GAPS_TOOL);
    const called = await rpc("tools/call", {
      name: SEARCH_GAPS_TOOL,
      arguments: {},
    });
    expect(called.result?.isError).toBeFalsy();
    const fromTool = SearchGapsSchema.parse(called.result?.structuredContent);
    expect(fromTool.gaps).toHaveLength(2);
    expect(fromTool.gaps[0]).toMatchObject({ searchesAtLeast: 30, days: 12 });

    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(fromTool);
    expect(doc).toHaveBeenCalledWith(DEMAND_REPORT_PATH);

    const events = await rpc("tools/call", {
      name: SEARCH_GAPS_TOOL,
      arguments: { kind: "event" },
    });
    expect(
      SearchGapsSchema.parse(events.result?.structuredContent).gaps.map(
        ({ kind }) => kind,
      ),
    ).toEqual(["event"]);
  });

  it("says it couldn't read, instead of that nothing was missing", async () => {
    vi.stubEnv("SEARCH_GAPS_OPEN", "1");
    Object.defineProperty(adminDb, "doc", {
      configurable: true,
      value: () => ({
        get: async () => {
          throw new Error("unavailable");
        },
      }),
    });
    expect((await GET()).status).toBe(503);
    expect(SEARCH_GAPS_PATH).toBe("/api/search-gaps");
  });
});

describe("counting an agent's searches", () => {
  // Each tool's real answer, so a renamed field can't quietly stop the count.
  it.each([
    ["search_jobs", { query: "zqxv blorptastic" }, "job"],
    ["search_events", { query: "zqxv blorptastic" }, "event"],
    ["search_funding", { query: "zqxv blorptastic" }, "funding"],
    ["find_organizations", { query: "zqxv blorptastic" }, "organization"],
    ["find_what_matters", { query: "zqxv blorptastic" }, "any"],
  ])("reads a miss from what %s really answers", async (tool, args, kind) => {
    const read: unknown[] = [];
    const response = await signedInMcp(
      new Request("https://buffaloprojects.com/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: tool, arguments: args },
        }),
      }),
      {
        createServer: () =>
          createPublicMcpServer({
            publicReader: {
              findOrganizations: async () => [],
              getOrganization: async () => null,
              listOrganizationActivity: async () => {
                throw new Error("not read here");
              },
            },
          }),
        countSearches: async (request, body, answer) => {
          read.push(...agentSearches(request, body, answer));
        },
      },
    );
    expect(response.status).toBe(200);
    expect(read).toEqual([{ kind, outcome: "none", terms: [OTHER_TERM] }]);
  });

  it("hands each answered request over once, and answers even if it hangs", async () => {
    vi.useFakeTimers();
    try {
      const countSearches = vi.fn(() => new Promise<void>(() => undefined));
      const answer = signedInMcp(
        new Request("https://buffaloprojects.com/mcp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/list",
            params: {},
          }),
        }),
        { countSearches },
      );
      await vi.waitFor(() => expect(countSearches).toHaveBeenCalledOnce());
      await vi.advanceTimersByTimeAsync(1500);
      expect((await answer).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });
});
