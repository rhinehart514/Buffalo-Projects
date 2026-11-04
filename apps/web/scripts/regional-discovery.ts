import { enqueueOpportunityResearch } from "../src/opportunityActions/reasoning";
import { rebuildProjections } from "../src/regionalDiscovery/reindex";
import { seedExistingInfrastructure } from "../src/regionalDiscovery/registry";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  RegionalDiscoveryEngine,
  type Region,
  type Baseline,
} from "../src/regionalDiscovery/engine";
import { DiscoveryStore } from "../src/regionalDiscovery/store";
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
