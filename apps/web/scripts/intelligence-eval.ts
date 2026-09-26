import { writeFile } from "node:fs/promises";

import { discoverInputSchema } from "../src/intelligence/contracts";
import { discover, type DiscoveryDependencies } from "../src/intelligence/discover";
import { evaluateDiscovery } from "../src/intelligence/evaluation";
import { stateHash } from "../src/intelligence/identity";
import { createJevProvider } from "../src/intelligence/providers/jev";
import { jevRunner, type JevRunner } from "../src/services/jev";
import {
  fixtureReader,
  fixtureRecords,
  fixtureTime,
} from "../src/intelligence/tests/fixtures";

const paid = process.argv.includes("--allow-paid-model-calls");
const model = process.argv.includes("--jev");
function modelRunner(): JevRunner {
  const run = paid ? jevRunner() : null;
  if (!run) {
    throw new Error(
      "Live Jev evaluation requires TYPESAFE_API_KEY and an explicit --allow-paid-model-calls flag. Default evaluation is local and free.",
    );
  }
  return run;
}
const liveRun = model ? modelRunner() : null;
const queries = [
  {
    id: "cad-build",
    request: "CAD physical hardware fabrication",
    relevant: ["synthetic-cad-ask", "synthetic-cad-class", "synthetic-cnc-job"],
  },
  {
    id: "cnc-work",
    request: "CNC machining manufacturing",
    relevant: ["synthetic-cnc-job", "synthetic-cad-class", "synthetic-cad-ask"],
  },
  {
    id: "bookkeeping",
    request: "bookkeeper accounting",
    relevant: ["synthetic-other-job"],
  },
  { id: "no-match", request: "unmatched-specific-fixture-term", relevant: [] },
];
const runs = [];
for (const query of queries) {
  const input = discoverInputSchema.parse({
    request: query.request,
    allowExternalProcessing: model,
  });
  const baseline: DiscoveryDependencies = {
    reader: fixtureReader(),
    now: () => fixtureTime,
  };
  const output = await discover(
    input,
    liveRun
      ? {
          ...baseline,
          provider: createJevProvider({
            run: liveRun,
            allowedSourceIds: ["fixture-source"],
          }),
          mode: "rank",
        }
      : baseline,
  );
  const labels = fixtureRecords.map((record) => ({
    queryId: query.id,
    recordId: record.id,
    relevant: query.relevant.includes(record.domainId),
  }));
  runs.push({
    query,
    metrics: evaluateDiscovery(query.id, output, labels),
    output,
  });
}
const report = {
  evaluatedAt: new Date().toISOString(),
  dataset:
    "Synthetic development fixtures. Not actual people, events, demand or verified Buffalo outcomes.",
  datasetHash: stateHash({ queries, fixtureRecords }),
  mode: model
    ? "live-provider-on-synthetic-data"
    : "local-only-no-provider-calls",
  releaseMeaning:
    "Regression and contract evidence only. This report does not authorize model-controlled ranking or autonomous action.",
  runs,
};
const argument = process.argv.find((value) => value.startsWith("--output="));
if (argument) {
  await writeFile(
    argument.slice("--output=".length),
    `${JSON.stringify(report, null, 2)}\n`,
    { encoding: "utf8", mode: 0o600 },
  );
}
console.log(JSON.stringify(report, null, 2));
