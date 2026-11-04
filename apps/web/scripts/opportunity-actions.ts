import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

import { opportunitySchema } from "../src/opportunityActions/contracts";
import { RegionalDiscoveryEngine } from "../src/regionalDiscovery/engine";
import { WNY_REGION } from "../src/regionalDiscovery/seeds";
import { DiscoveryStore } from "../src/regionalDiscovery/store";
import {
  enqueueOpportunityResearch,
  proposeOpportunity,
  verifyOpportunityProposal,
  publishOpportunityProposal,
  reportOpportunityResearch,
} from "../src/opportunityActions/reasoning";

const args = process.argv.slice(2);
const command = args[0] ?? "report";
const arg = (key: string, fallback = "") =>
  args.find((value) => value.startsWith(`--${key}=`))?.slice(key.length + 3) ??
  fallback;
const root = fileURLToPath(new URL("..", import.meta.url));
const state = resolve(arg("state", join(root, ".cache/regional-discovery")));
const store = new DiscoveryStore(join(state, "engine.sqlite"));
const engine = new RegionalDiscoveryEngine(
  store,
  WNY_REGION,
  join(state, "blobs"),
);
async function main() {
  if (command === "tasks")
    return enqueueOpportunityResearch(engine, {
      limit: Number(arg("limit", "12")),
    });
  if (command === "propose")
    return proposeOpportunity(
      engine,
      opportunitySchema.parse(
        JSON.parse(readFileSync(resolve(arg("file")), "utf8")),
      ),
    );
  if (command === "verify") return verifyOpportunityProposal(engine, arg("id"));
  if (command === "publish")
    return publishOpportunityProposal(engine, arg("id"), {
      reviewed: args.includes("--reviewed"),
      outputPath: resolve(
        arg(
          "output",
          join(root, "src/opportunityActions/catalog-additions.json"),
        ),
      ),
    });
  if (command === "report") return reportOpportunityResearch(engine);
  throw new Error(`Unknown opportunity action command: ${command}`);
}
main()
  .then((value) => console.log(JSON.stringify(value, null, 2)))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(() => store.close());
