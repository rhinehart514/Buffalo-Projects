#!/usr/bin/env tsx
/**
 * Scores Jev's description facts (propose-and-pick), job classifications,
 * and O*NET occupation codes against the golden and labeled fixtures.
 *
 *   pnpm jobs:eval          replay the committed recordings (no key needed)
 *   pnpm jobs:eval --live   re-record every answer with TYPESAFE_API_KEY
 */
import { jobEvalFailures } from "../src/jobs/evalFloors";

import {
  EVAL_FIELDS,
  runClassificationEval,
} from "../src/jobs/classificationEval";
import { JOB_FACT_RULES } from "../src/jobs/decisionGates";
import {
  FACT_FIELDS,
  runJobFactsEval,
  runStatementEval,
  sameFact,
  STATEMENT_EVAL_FIELDS,
  scoreWith,
  tuneRules,
  type EvalScore,
  type FieldScore,
} from "../src/jobs/factsEval";
import { runOccupationEval } from "../src/jobs/occupationEval";
import { PUBLISHED_STATEMENTS } from "../src/jobs/postingStatements";
import { jevRunner, rateLimited } from "../src/services/jev";

const live = process.argv.includes("--live");
const jev = live ? jevRunner() : null;
if (live && !jev) {
  throw new Error("--live needs TYPESAFE_API_KEY");
}
const run = jev ? rateLimited(jev, 1_200) : undefined;

const percent = (value: number) => `${(value * 100).toFixed(1)}%`.padStart(7);

function row(label: string, score: FieldScore): string {
  return `${label.padEnd(15)} precision ${percent(score.precision)}  recall ${percent(score.recall)}  (tp ${score.truePositives}, fp ${score.falsePositives}, fn ${score.falseNegatives})`;
}

function table(title: string, score: EvalScore): void {
  console.log(title);
  for (const field of FACT_FIELDS) {
    console.log(`  ${row(field, score.fields[field])}`);
  }
  console.log(
    `  skill requirement right on ${percent(score.skillRequirementAccuracy)} of found skills`,
  );
}

const facts = await runJobFactsEval(run ? { run } : {});
const tuneSet = facts.results.filter((result) => result.split === "tune");
const holdoutSet = facts.results.filter((result) => result.split === "holdout");
console.log(
  `facts (${run ? "live" : "replay"}): ${facts.results.length} postings, ${tuneSet.length} tune / ${holdoutSet.length} held out`,
);
if (run) {
  console.log(
    `  ${facts.stats.calls} calls, ${facts.stats.inputTokens} input and ${facts.stats.outputTokens} output tokens`,
  );
}
console.log(`rules in use: ${JSON.stringify(JOB_FACT_RULES)}\n`);
table("all postings", facts.all);
table("\nheld out", facts.holdout);

const tuned = tuneRules(tuneSet);
console.log(`\nrules tuned on the tune half: ${JSON.stringify(tuned)}`);
table("held out, tuned rules", scoreWith(holdoutSet, tuned));
table("tune half, tuned rules", scoreWith(tuneSet, tuned));

function calibration(title: string, buckets: typeof facts.calibration) {
  console.log(`\n${title}`);
  console.log("  probability   spans   labeled value   rate");
  for (const bucket of buckets) {
    console.log(
      `  ${bucket.label}   ${String(bucket.count).padStart(5)}   ${String(bucket.positives).padStart(13)}   ${bucket.rate === null ? "      -" : percent(bucket.rate)}`,
    );
  }
}
calibration("calibration (pay, deadline, and skill spans)", facts.calibration);
for (const [field, buckets] of Object.entries(facts.calibrationByField)) {
  calibration(`calibration: ${field}`, buckets);
}

console.log("\nmisses (label -> published)");
for (const { fixture, predicted } of facts.results) {
  for (const field of ["pay", "experience", "deadline"] as const) {
    const want = fixture.expected[field];
    const got = predicted[field];
    if (
      (want !== null || got !== null) &&
      (want === null || got === null || !sameFact(field, want, got))
    ) {
      console.log(
        `  ${fixture.id} ${field}: ${JSON.stringify(want)} -> ${JSON.stringify(got)}`,
      );
    }
  }
  const want = new Map(
    fixture.expected.skills.map((skill) => [skill.value, skill.requirement]),
  );
  const got = new Map(
    predicted.skills.map((skill) => [skill.value, skill.requirement]),
  );
  for (const [tag, requirement] of got) {
    if (want.get(tag) !== requirement) {
      console.log(
        `  ${fixture.id} skill ${tag}: ${want.get(tag) ?? "none"} -> ${requirement}`,
      );
    }
  }
  for (const [tag, requirement] of want) {
    if (!got.has(tag)) {
      console.log(`  ${fixture.id} skill ${tag}: ${requirement} -> none`);
    }
  }
}

const classes = await runClassificationEval(run ? { run } : {});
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

const occupations = await runOccupationEval(run ? { run } : {});
console.log(
  `\nO*NET occupations (${run ? "live" : "replay"}): ${occupations.total} labeled postings`,
);
if (run) {
  console.log(
    `  ${occupations.stats.calls} calls, ${occupations.stats.inputTokens} input and ${occupations.stats.outputTokens} output tokens`,
  );
}
console.log(
  `  proposal recall ${percent(occupations.proposalRecall)}   raw acc ${percent(occupations.rawAccuracy)}   accepted ${occupations.accepted}/${occupations.total}   accepted precision ${percent(occupations.acceptedPrecision)}`,
);
console.log(
  `  tech jobs on accepted codes: tp ${occupations.tech.truePositives}, fp ${occupations.tech.falsePositives}, fn ${occupations.tech.falseNegatives}`,
);
console.log("  confidence   n     accuracy");
for (const bucket of occupations.calibration) {
  console.log(
    `  ${bucket.label}   ${String(bucket.count).padStart(3)}   ${bucket.accuracy === null ? "      -" : percent(bucket.accuracy)}`,
  );
}
console.log("\nmisses (labels -> choice @ confidence, published)");
for (const result of occupations.results) {
  const right =
    result.choice === null || result.choice === "none"
      ? result.expected.length === 0
      : result.expected.includes(result.choice);
  if (!right) {
    const proposed = result.proposed.some((code) =>
      result.expected.includes(code),
    )
      ? ""
      : " (no label proposed)";
    console.log(
      `  ${result.id}: ${result.expected.join("|") || "none"} -> ${result.choice ?? "not asked"} @ ${result.confidence?.toFixed(2) ?? "-"}, published ${result.published ?? "none"}${proposed}`,
    );
  }
}

const statements = runStatementEval();
console.log(
  `\nposting statements (code, no model): ${statements.tune.postings} tune / ${statements.holdout.postings} held out`,
);
for (const split of ["holdout", "all"] as const) {
  console.log(`  ${split}`);
  for (const field of STATEMENT_EVAL_FIELDS) {
    const published =
      field === "workMode" || PUBLISHED_STATEMENTS[field] ? "" : "  (gated)";
    console.log(
      `    ${row(field, statements[split].fields[field])}${published}`,
    );
  }
}

const failures = jobEvalFailures(facts, classes, occupations, statements);
if (failures.length)
  throw new Error(`Jobs eval failed: ${failures.join("; ")}`);
