#!/usr/bin/env tsx
/**
 * Says what to do about each job source the last refresh could not read, and
 * proposes a replacement for one that moved. Read-only: proposals go to
 * artifacts/source-repairs.json and no tracked file changes.
 *
 *   pnpm jobs:repair                 from artifacts/jobs-refresh-report.json
 *   pnpm jobs:repair --production    from what buffaloprojects.com says now
 *   pnpm jobs:repair --source=<id>[,<id>]
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { z } from "zod";

import { gateCandidate } from "../src/jobs/finder/gate";
import { liveReads, probeSource } from "../src/jobs/finder/live";
import { JobsRefreshReportSchema } from "../src/jobs/refreshReport";
import { SourceDefinitionSchema } from "../src/jobs/sourceDefinition";
import definitions from "../src/jobs/sourceDefinitions.json";
import {
  repairSource,
  type DetectReplacement,
  type Repair,
} from "../src/triage/jobRepair";
import {
  selectTriageCases,
  type JobsRefreshReport,
} from "../src/triage/reports";

import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const artifacts = join(appRoot, "artifacts");

const SourceRowsSchema = z.object({
  checkedAt: z.string(),
  sources: z.array(
    z.object({
      sourceId: z.string(),
      organization: z.string(),
      status: z.enum(["healthy", "partial", "retained", "failed", "not-run"]),
      lastSuccessfulAt: z.string().nullable(),
      publishedPostingCount: z.number(),
      reason: z.string().nullable(),
    }),
  ),
  pagination: z.object({ nextCursor: z.string().nullable() }),
});

/** The public MCP's source list, which carries each failure's reason. */
async function productionReport(): Promise<JobsRefreshReport> {
  const response = await fetch("https://buffaloprojects.com/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "User-Agent": "BuffaloProjectsJobsCollector/1.0",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "list_job_sources", arguments: { limit: 150 } },
    }),
  });
  const body = await response.text();
  const data = body.startsWith("{")
    ? body
    : (/^data: (.*)$/mu.exec(body)?.[1] ?? "");
  const answer = z
    .object({
      result: z.object({
        structuredContent: z.unknown().optional(),
        content: z.array(z.object({ text: z.string() })),
      }),
    })
    .parse(JSON.parse(data));
  const rows = SourceRowsSchema.parse(
    answer.result.structuredContent ??
      JSON.parse(answer.result.content[0]?.text ?? ""),
  );
  if (rows.pagination.nextCursor) {
    throw new Error("More than 150 sources: page through list_job_sources.");
  }
  return {
    generatedAt: rows.checkedAt,
    validationErrors: [],
    sourceRuns: rows.sources.map((source) => ({
      sourceId: source.sourceId,
      organization: source.organization,
      collector: "unknown",
      status: source.status,
      lastSuccessfulAt: source.lastSuccessfulAt,
      observed: 0,
      published: source.publishedPostingCount,
      previous: source.publishedPostingCount,
      reason: source.reason,
    })),
  };
}

/** Whatever the finder needs; this script only passes it along. */
interface FinderDeps {
  readonly live?: boolean;
}

/**
 * The finder, when it is in the tree. Loaded by path so this script runs
 * without it.
 */
async function finder(): Promise<DetectReplacement | null> {
  const path = join(appRoot, "src", "jobs", "finder", "detect.ts");
  if (!existsSync(path)) {
    return null;
  }
  // The finder's contract; its answer is gated before anything uses it.
  const module: {
    detectEmployer: (
      target: Parameters<DetectReplacement>[0],
      deps: FinderDeps,
    ) => ReturnType<DetectReplacement>;
    liveFinderDeps?: () => FinderDeps;
  } = await import(pathToFileURL(path).href);
  const deps = module.liveFinderDeps?.() ?? {};
  return (target) => module.detectEmployer(target, deps);
}

async function main(): Promise<void> {
  const reportPath = join(artifacts, "jobs-refresh-report.json");
  const report = process.argv.includes("--production")
    ? await productionReport()
    : JobsRefreshReportSchema.parse(
        JSON.parse(readFileSync(reportPath, "utf8")),
      );
  const wanted = process.argv
    .find((argument) => argument.startsWith("--source="))
    ?.slice("--source=".length)
    .split(",");
  const emptied = report.sourceRuns.filter(
    (run) =>
      run.status === "healthy" && run.published === 0 && run.previous >= 10,
  );
  const cases = selectTriageCases(
    {
      ...report,
      sourceRuns: [
        ...report.sourceRuns.filter((run) => !emptied.includes(run)),
        ...emptied.map((run) => ({
          ...run,
          status: "failed" as const,
          reason: `returned 0 jobs after ${run.previous}`,
        })),
      ],
    },
    null,
  ).filter((entry) => !wanted || wanted.includes(entry.sourceId));
  const registry = z.array(SourceDefinitionSchema).parse(definitions);
  const reads = liveReads();
  const detect = await finder();
  const repairs: Repair[] = [];
  // One at a time: polite to hosts that several sources share.
  for (const entry of cases) {
    const repair = await repairSource(entry, {
      definitions: registry,
      probe: (url) => probeSource(url),
      detect,
      gate: (definition, replaces) =>
        gateCandidate(definition, {
          ...reads,
          registered: registry,
          replaces,
          now: new Date(),
        }),
    });
    repairs.push(repair);
    console.log(
      `${repair.action.padEnd(14)} ${repair.organization}: ${repair.reason}`,
    );
  }
  atomicJsonWrite(join(artifacts, "source-repairs.json"), {
    generatedAt: report.generatedAt,
    repairs,
  });
  const totals = new Map<string, number>();
  for (const repair of repairs) {
    totals.set(repair.action, (totals.get(repair.action) ?? 0) + 1);
  }
  console.log(
    `\n${repairs.length} sources: ${[...totals].map(([action, total]) => `${total} ${action}`).join(", ")}. Proposals: artifacts/source-repairs.json`,
  );
}

await main();
