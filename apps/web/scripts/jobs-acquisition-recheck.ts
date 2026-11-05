import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";

import { collectConfiguredSource } from "../src/jobs/acquisition";
import { compareSourceObservation } from "../src/jobs/acquisitionExperiment";
import { AUTOMATED_COLLECTOR_CONFIGS } from "../src/jobs/collectorConfigs";

const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(
    "tsx scripts/jobs-acquisition-recheck.ts --cohort <first-observation.json> --out <new-report.json>",
  );
} else {
  const cohortPath = args[args.indexOf("--cohort") + 1];
  const outPath = args[args.indexOf("--out") + 1];
  if (
    !args.includes("--cohort") ||
    !args.includes("--out") ||
    !cohortPath ||
    !outPath
  ) {
    throw new Error("Both --cohort and --out are required");
  }
  if (existsSync(outPath))
    throw new Error("Refusing to overwrite a prior observation");
  const cohorts = z
    .array(
      z.object({
        sourceUrl: z.string().url(),
        observedAt: z.string().datetime(),
        ids: z.array(z.string()),
      }),
    )
    .parse(JSON.parse(readFileSync(cohortPath, "utf8")));
  // Only already reviewed, registered sources can be rechecked by this worker.
  const configs = cohorts.map((cohort) => {
    const config = AUTOMATED_COLLECTOR_CONFIGS.find(
      (candidate) => candidate.sourceUrl === cohort.sourceUrl,
    );
    if (!config)
      throw new Error(`No registered automated source for ${cohort.sourceUrl}`);
    return { config, cohort };
  });
  const observations = [];
  for (const { config, cohort } of configs) {
    const started = Date.now();
    const result = await collectConfiguredSource(config);
    const observedAt = new Date().toISOString();
    const ids = result.jobs.flatMap((job) =>
      job.externalId == null ? [] : [String(job.externalId)],
    );
    observations.push({
      sourceUrl: cohort.sourceUrl,
      observedAt,
      ids,
      status: result.status,
      elapsedMs: Date.now() - started,
      evidence: result.evidence,
      failures: result.failures,
      detailFailures: result.detailFailures,
      comparison: compareSourceObservation(cohort, {
        observedAt,
        ids,
        status: result.status,
      }),
    });
  }
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        observations,
        maintenanceCostPer1000Jobs: null,
        note: "Feed persistence is not application availability. Missing/unavailable is not proven closure.",
      },
      null,
      2,
    ) + "\n",
    { flag: "wx" },
  );
  console.log(`Saved ${observations.length} source observations to ${outPath}`);
}
