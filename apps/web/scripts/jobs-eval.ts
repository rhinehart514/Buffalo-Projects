#!/usr/bin/env tsx
/**
 * Scores job-facts extraction and Jev job classifications against the
 * golden and labeled fixtures.
 *
 *   pnpm jobs:eval          replay the committed recordings (no keys needed)
 *   pnpm jobs:eval --live   re-record with every model whose key is set
 *                           (OPENAI_API_KEY for facts, TYPESAFE_API_KEY for
 *                           Jev) and replay the other
 */
import {
  EVAL_FIELDS,
  runClassificationEval,
} from "../src/jobs/classificationEval";
import { runJobFactsEval, type EvalScore } from "../src/jobs/factsEval";
import { jevRunner, rateLimited } from "../src/services/jev";
import {
  createStructuredResponse,
  isOpenAiConfigured,
} from "../src/services/openaiClient";

const live = process.argv.includes("--live");
const factsLive = live && isOpenAiConfigured();
const jev = live ? jevRunner() : null;
if (live && !factsLive && !jev) {
  throw new Error("--live needs OPENAI_API_KEY or TYPESAFE_API_KEY");
}

const percent = (value: number) => `${(value * 100).toFixed(1)}%`.padStart(7);

const facts = await runJobFactsEval(
  factsLive ? { create: createStructuredResponse } : {},
);

function row(label: string, score: EvalScore["overall"]): string {
  return `${label.padEnd(12)} precision ${percent(score.precision)}  recall ${percent(score.recall)}  (tp ${score.truePositives}, fp ${score.falsePositives}, fn ${score.falseNegatives})`;
}

console.log(
  `facts (${factsLive ? "live" : "replay"}): ${facts.results.length} postings\n`,
);
console.log("verified (what publishes)");
for (const [field, score] of Object.entries(facts.verified.fields)) {
  console.log(`  ${row(field, score)}`);
}
console.log(`  ${row("overall", facts.verified.overall)}`);
console.log(`\nunverified (the model taken at its word)`);
console.log(`  ${row("overall", facts.unverified.overall)}`);
console.log("\nrejected");
for (const { fixture, rejected } of facts.results) {
  for (const reason of rejected) {
    console.log(`  ${fixture.id}: ${reason}`);
  }
}

const classes = await runClassificationEval(
  jev ? { run: rateLimited(jev, 1_200) } : {},
);
console.log(
  `\nJev classifications (${jev ? "live" : "replay"}): ${classes.results.length} postings (${classes.results.filter((r) => r.set === "golden").length} golden, ${classes.results.filter((r) => r.set === "labeled").length} labeled)`,
);
if (jev) {
  console.log(
    `  ${classes.stats.calls} calls, ${classes.stats.inputTokens} input and ${classes.stats.outputTokens} output tokens`,
  );
}
console.log(
  "\nfield        raw acc   published acc   accepted   accepted precision",
);
for (const field of EVAL_FIELDS) {
  const score = classes.fields[field];
  console.log(
    `  ${field.padEnd(10)} ${percent(score.rawAccuracy)}   ${percent(score.publishedAccuracy)}         ${String(score.accepted).padStart(3)}/${score.total}    ${percent(score.acceptedPrecision)}`,
  );
}
console.log("\ncalibration (all three fields, top choice)");
console.log("  confidence   n     accuracy");
for (const bucket of classes.calibration) {
  console.log(
    `  ${bucket.label}   ${String(bucket.count).padStart(3)}   ${bucket.accuracy === null ? "      -" : percent(bucket.accuracy)}`,
  );
}
console.log("\nmisses (label -> choice @ confidence, published)");
for (const result of classes.results) {
  for (const field of EVAL_FIELDS) {
    const decision = result.fields[field];
    if (decision.choice !== decision.expected) {
      console.log(
        `  ${result.id} ${field}: ${decision.expected} -> ${decision.choice} @ ${decision.confidence.toFixed(2)}, published ${decision.published}`,
      );
    }
  }
}
