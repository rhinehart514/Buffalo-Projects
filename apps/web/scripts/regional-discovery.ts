import { enqueueOpportunityResearch } from "../src/opportunityActions/reasoning";
import { rebuildProjections } from "../src/regionalDiscovery/reindex";
import { seedExistingInfrastructure } from "../src/regionalDiscovery/registry";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { z } from "zod";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  RegionalDiscoveryEngine,
  type Region,
  type Baseline,
} from "../src/regionalDiscovery/engine";
import { DiscoveryStore } from "../src/regionalDiscovery/store";
import {
  checkPass,
  likelyDuplicates,
  passBatchSchema,
  proposeDuplicateResolutions,
  type LiveIndex,
  resolveDuplicate,
  resolutionSchema,
  restoreFilteredTasks,
  selectBatch,
  triageTasks,
  undoResolution,
} from "../src/regionalDiscovery/pass";
import { loadProductionBaseline } from "../src/regionalDiscovery/baseline";
import { WNY_REGION } from "../src/regionalDiscovery/seeds";
import {
  reviewProposal,
  type AgentProposal,
} from "../src/regionalDiscovery/agents";

const args = process.argv.slice(2);
const command = args[0] ?? "run";
function arg(name: string, fallback: string) {
  return (
    args
      .find((value) => value.startsWith(`--${name}=`))
      ?.slice(name.length + 3) ?? fallback
  );
}
const root = fileURLToPath(new URL("..", import.meta.url));
const state = resolve(arg("state", join(root, ".cache/regional-discovery")));
mkdirSync(state, { recursive: true });
const region: Region = args.some((value) => value.startsWith("--region="))
  ? (JSON.parse(readFileSync(resolve(arg("region", "")), "utf8")) as Region)
  : WNY_REGION;
const maxSources = Number(arg("max-sources", "40"));
if (!Number.isInteger(maxSources) || maxSources < 1 || maxSources > 100) {
  throw new Error("max-sources must be an integer between 1 and 100");
}
const store = new DiscoveryStore(join(state, "engine.sqlite"));
const engine = new RegionalDiscoveryEngine(store, region, join(state, "blobs"));
let stopped = false;
process.on("SIGTERM", () => {
  stopped = true;
});
process.on("SIGINT", () => {
  stopped = true;
});
/** Reads the live index politely: one request at a time, backing off on 429. */
function publicLiveIndex(origin = "https://buffaloprojects.com"): LiveIndex {
  async function get<T>(
    url: string,
    schema: z.ZodType<T>,
    init?: RequestInit,
  ): Promise<T> {
    for (let attempt = 0; attempt < 5; attempt++) {
      await new Promise((wait) => setTimeout(wait, 1200));
      const response = await fetch(url, init);
      if (response.status === 429) {
        const after = Number(response.headers.get("retry-after") ?? "10");
        await new Promise((wait) => setTimeout(wait, after * 1000));
        continue;
      }
      if (!response.ok) {
        throw new Error(`${url} answered HTTP ${response.status}`);
      }
      return schema.parse(await response.json());
    }
    throw new Error(`${url} kept answering 429`);
  }
  const eventsSchema = z.object({
    events: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        startDate: z.string(),
        feedId: z.string().optional(),
      }),
    ),
  });
  return {
    async events(query, from, to) {
      const rpc = await get(
        `${origin}/api/events/mcp`,
        z.object({
          result: z.object({
            structuredContent: z.unknown().optional(),
            content: z.array(z.object({ text: z.string().optional() })),
          }),
        }),
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: {
              name: "search_events",
              arguments: { query, from, to, limit: 50 },
            },
          }),
        },
      );
      return eventsSchema.parse(
        rpc.result.structuredContent ??
          JSON.parse(rpc.result.content[0]?.text ?? "{}"),
      ).events;
    },
    async jobs(query) {
      const page = await get(
        `${origin}/api/jobs?${new URLSearchParams({ q: query, limit: "20" })}`,
        z.object({
          jobs: z.array(
            z.object({
              id: z.string(),
              title: z.string(),
              employer: z.string().optional(),
              url: z.string(),
            }),
          ),
        }),
      );
      return page.jobs;
    },
  };
}

async function run() {
  engine.seed();
  if (command === "baseline") {
    const baseline = await loadProductionBaseline();
    engine.setBaseline(baseline);
    writeFileSync(
      join(state, "production-baseline.json"),
      JSON.stringify(baseline, null, 2),
    );
    console.log(
      JSON.stringify({
        ...baseline,
        urls: baseline.urls.length,
        entityNames: baseline.entityNames.length,
      }),
    );
    return;
  }
  if (args.some((value) => value.startsWith("--baseline=")))
    engine.setBaseline(
      JSON.parse(
        readFileSync(resolve(arg("baseline", "")), "utf8"),
      ) as Baseline,
    );
  else if (!engine.getBaseline()) {
    try {
      engine.setBaseline(
        JSON.parse(
          readFileSync(join(state, "production-baseline.json"), "utf8"),
        ) as Baseline,
      );
    } catch {
      throw new Error(
        "A live comparison baseline is required. Run baseline first.",
      );
    }
  }
  if (command === "reindex") {
    console.log(JSON.stringify(rebuildProjections(engine)));
    return;
  }
  if (command === "report") {
    const report = engine.report(Number(arg("limit", "30")));
    const out = JSON.stringify(report, null, 2);
    writeFileSync(join(state, "report.json"), out);
    console.log(out);
    return;
  }
  if (command === "tasks") {
    console.log(JSON.stringify(engine.report(100).nextTasks, null, 2));
    return;
  }
  if (command === "propose") {
    const proposal = JSON.parse(
      readFileSync(resolve(arg("file", "")), "utf8"),
    ) as AgentProposal;
    console.log(
      JSON.stringify(await reviewProposal(engine, proposal), null, 2),
    );
    return;
  }
  const batchPath = join(state, "pass-batch.json");
  if (command === "triage") {
    console.log(
      JSON.stringify(triageTasks(engine, args.includes("--apply")), null, 2),
    );
    return;
  }
  if (command === "restore-filtered") {
    console.log(JSON.stringify({ restored: restoreFilteredTasks(engine) }));
    return;
  }
  if (command === "batch") {
    const batch = selectBatch(engine, {
      failures: Number(arg("failures", "25")),
      candidates: Number(arg("candidates", "25")),
    });
    writeFileSync(batchPath, JSON.stringify(batch, null, 2));
    // Re-read every batch source now, so each decision rests on a fresh read.
    const summary = await engine.cycle({ urls: batch.sources });
    console.log(
      JSON.stringify(
        {
          batch: batchPath,
          tasks: batch.taskIds.length,
          sources: batch.sources.length,
          reread: summary,
        },
        null,
        2,
      ),
    );
    return;
  }
  if (command === "duplicates") {
    console.log(
      JSON.stringify(
        likelyDuplicates(engine, Number(arg("limit", "200"))),
        null,
        2,
      ),
    );
    return;
  }
  if (command === "match-duplicates") {
    const proposals = await proposeDuplicateResolutions(
      engine,
      publicLiveIndex(),
      new Date().toISOString().slice(0, 10),
    );
    const out = join(state, "duplicate-proposals.json");
    writeFileSync(out, JSON.stringify(proposals.resolutions, null, 2));
    console.log(
      JSON.stringify(
        {
          proposals: out,
          same: proposals.resolutions.filter((r) => r.decision === "same")
            .length,
          different: proposals.resolutions.filter(
            (r) => r.decision === "different",
          ).length,
          review: proposals.review,
        },
        null,
        2,
      ),
    );
    return;
  }
  if (command === "resolve") {
    // One resolution or an array of them; each keeps its own reason.
    const input: unknown = JSON.parse(
      readFileSync(resolve(arg("file", "")), "utf8"),
    );
    const resolutions = resolutionSchema
      .array()
      .parse(Array.isArray(input) ? input : [input]);
    console.log(
      JSON.stringify(
        resolutions.map((resolution) => resolveDuplicate(engine, resolution)),
      ),
    );
    return;
  }
  if (command === "unresolve") {
    console.log(
      JSON.stringify({ undone: undoResolution(engine, arg("record", "")) }),
    );
    return;
  }
  if (command === "check") {
    const batch = passBatchSchema.parse(
      JSON.parse(readFileSync(resolve(arg("batch", batchPath)), "utf8")),
    );
    const result = checkPass(engine, batch);
    console.log(JSON.stringify(result, null, 2));
    if (!result.pass) process.exitCode = 1;
    return;
  }
  if (command === "add-source") {
    console.log(
      JSON.stringify({
        added: engine.addSource(
          arg("url", ""),
          null,
          "agent exploration proposal",
        ),
      }),
    );
    return;
  }
  if (command !== "run" && command !== "watch")
    throw new Error(`Unknown command: ${command}`);
  seedExistingInfrastructure(engine);
  do {
    try {
      const summary = await engine.cycle({
        maxSources,
        maxDepth: Number(arg("max-depth", "4")),
        force: args.includes("--force"),
      });
      const actionResearch = enqueueOpportunityResearch(engine, { limit: 6 });
      console.log(JSON.stringify({ ...summary, actionResearch }));
      writeFileSync(
        join(state, "report.json"),
        JSON.stringify(engine.report(), null, 2),
      );
    } catch (error) {
      console.error(error);
      if (command !== "watch") throw error;
    }
    if (command === "watch" && !stopped)
      await new Promise<void>((resolveWait) => {
        const timer = setTimeout(
          resolveWait,
          Math.max(60, Number(arg("interval-seconds", "900"))) * 1000,
        );
        const stop = () => {
          clearTimeout(timer);
          resolveWait();
        };
        process.once("SIGTERM", stop);
        process.once("SIGINT", stop);
      });
  } while (command === "watch" && !stopped);
}
run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => store.close());
