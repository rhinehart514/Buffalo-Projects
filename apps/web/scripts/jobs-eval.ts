#!/usr/bin/env tsx
/**
 * Scores job-facts extraction against the golden fixtures.
 *
 *   pnpm jobs:eval          replay the committed recordings (no key needed)
 *   pnpm jobs:eval --live   call the model, rewrite the recordings, and score
 */
import { runJobFactsEval, type EvalScore } from "../src/jobs/factsEval";
import {
  createStructuredResponse,
  isOpenAiConfigured,
} from "../src/services/openaiClient";

const live = process.argv.includes("--live");
if (live && !isOpenAiConfigured()) {
  throw new Error("--live needs OPENAI_API_KEY");
}

const result = await runJobFactsEval(
  live ? { create: createStructuredResponse } : {},
);

function row(label: string, score: EvalScore["overall"]): string {
  const percent = (value: number) => `${(value * 100).toFixed(1)}%`.padStart(7);
  return `${label.padEnd(12)} precision ${percent(score.precision)}  recall ${percent(score.recall)}  (tp ${score.truePositives}, fp ${score.falsePositives}, fn ${score.falseNegatives})`;
}

console.log(`${live ? "live" : "replay"}: ${result.results.length} postings\n`);
console.log("verified (what publishes)");
for (const [field, score] of Object.entries(result.verified.fields)) {
  console.log(`  ${row(field, score)}`);
}
console.log(`  ${row("overall", result.verified.overall)}`);
console.log(`\nunverified (the model taken at its word)`);
console.log(`  ${row("overall", result.unverified.overall)}`);
console.log("\nrejected");
for (const { fixture, rejected } of result.results) {
  for (const reason of rejected) {
    console.log(`  ${fixture.id}: ${reason}`);
  }
}
