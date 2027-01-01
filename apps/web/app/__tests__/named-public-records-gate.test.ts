// @vitest-environment node

import "@/test/pinJobsSnapshotClock";

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import DataPage from "../(public)/data/jobs/page";
import { GET as getCsv } from "../(public)/data/jobs/public-records.csv/route";
import FilingsPage, { generateMetadata } from "../(public)/data/filings/page";
import { GET as getAgentCard } from "../.well-known/agent-card.json/route";
import { GET as getPublicFacts } from "../.well-known/buffalo.json/route";
import { GET as getServerCard } from "../.well-known/mcp.json/route";
import { GET as getAgentsGuide } from "../agents.md/route";
import { GET as getFilings } from "../api/records/filings/route";
import { GET as getLlmsText } from "../llms.txt/route";
import { publicPageIndex } from "../publicPageIndex";

import { createPublicMcpServer } from "@/adapters/mcp/publicServer";
import { readBundledSnapshot } from "@/data/bundledSnapshots";
import {
  FILINGS_PATH,
  FILINGS_TOOL,
  searchFilings,
} from "@/publicRecords/filings";
import { PublicRecordsSnapshotSchema } from "@/publicRecords/schema";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";
import { signedInMcp } from "@/test/signedInMcp";

pinClockToJobsSnapshot();

/** Every business name the open gate would show, from the fixed sample. */
const NAMES = searchFilings(
  readBundledSnapshot("publicRecords", PublicRecordsSnapshotSchema),
  { limit: 10_000 },
  () => false,
)
  .filings.flatMap(({ name, otherNames }) => [name, ...otherNames])
  .filter((name) => name.length > 8);

const open = () => vi.stubEnv("PUBLIC_RECORDS_NAMED_OPEN", "1");
afterEach(() => {
  vi.unstubAllEnvs();
});

const page = () => FilingsPage({ searchParams: Promise.resolve({}) });
const api = (query = "") =>
  getFilings(
    new Request(`https://buffaloprojects.com/api/records/filings${query}`),
  );

async function mcp(
  method: string,
  params?: { name: string; arguments: { near: string } },
) {
  const response = await signedInMcp(
    new Request("https://buffaloprojects.com/mcp", {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method,
        params: params ?? {},
      }),
    }),
    { createServer: () => createPublicMcpServer() },
  );
  return response.text();
}

/** Everything a crawler, an agent or a reader gets that could mention these. */
async function surfaces(): Promise<Record<string, string>> {
  return {
    "/data/jobs, JSON-LD included": renderToStaticMarkup(await DataPage()),
    "public-records.csv": await (await getCsv()).text(),
    "page index": JSON.stringify(await publicPageIndex()),
    "llms.txt": await (await getLlmsText()).text(),
    "agents.md": await getAgentsGuide().text(),
    "buffalo.json": await getPublicFacts().text(),
    "mcp.json": await getServerCard().text(),
    "agent-card.json": await getAgentCard().text(),
    "tools/list": await mcp("tools/list"),
  };
}

describe("public records by name, behind PUBLIC_RECORDS_NAMED_OPEN", () => {
  it.each(["", "0", "true"])(
    "is off for %j: no page, no API, no tool",
    async (value) => {
      vi.stubEnv("PUBLIC_RECORDS_NAMED_OPEN", value);
      await expect(page()).rejects.toThrow(/404/u);
      await expect(
        generateMetadata({ searchParams: Promise.resolve({}) }),
      ).rejects.toThrow(/404/u);
      const response = await api("?near=Buffalo");
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "Not found" });
      const called = await mcp("tools/call", {
        name: FILINGS_TOOL,
        arguments: { near: "Buffalo" },
      });
      expect(called).toMatch(/not found/iu);
      expect(NAMES.filter((name) => called.includes(name))).toEqual([]);
    },
  );

  it("leaks no name, and no mention of the view, while it is off", async () => {
    expect(NAMES.length).toBeGreaterThan(5);
    for (const [surface, text] of Object.entries(await surfaces())) {
      expect(text.length, surface).toBeGreaterThan(50);
      expect(text, surface).not.toContain(FILINGS_PATH);
      expect(text, surface).not.toContain("/api/records/filings");
      expect(text, surface).not.toContain(FILINGS_TOOL);
      expect(
        NAMES.filter((name) => text.includes(name)),
        surface,
      ).toEqual([]);
    }
  });

  it("opens in every place at once, and says how old the copy is", async () => {
    open();
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("Applied for a liquor license");
    expect(html).toMatch(/Read [A-Z][a-z]+ \d+, 2026/u);
    const body = z
      .object({ total: z.number(), filings: z.array(z.unknown()) })
      .parse(await (await api("?near=Erie%20County&limit=2")).json());
    expect(body.filings).toHaveLength(2);
    expect(
      await mcp("tools/call", {
        name: FILINGS_TOOL,
        arguments: { near: "Erie County", limit: 2 },
      }),
    ).toContain("Applied for a liquor license");
    const found = await surfaces();
    for (const surface of ["tools/list", "mcp.json", "llms.txt", "agents.md"]) {
      expect(found[surface], surface).toContain(FILINGS_TOOL);
    }
    expect(found["page index"]).toContain(FILINGS_PATH);
    expect(found["/data/jobs, JSON-LD included"]).toContain(FILINGS_PATH);
  });

  it("names the parameter it rejects", async () => {
    open();
    const unknown = await api("?applicant=doe");
    expect(unknown.status).toBe(400);
    expect(await unknown.json()).toEqual({
      error: "Unknown parameter: applicant",
    });
  });
});
