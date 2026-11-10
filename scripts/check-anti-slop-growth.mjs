#!/usr/bin/env node
// The anti-slop baseline (`.anti-slop-baseline.json`) grandfathers existing
// findings per fingerprint, and `--update-baseline` can re-bless anything.
// This check makes the totals one-way relative to main: a branch may lower a
// rule's count or the number of reviewed suppressions, but raising either
// needs a commit trailer on the branch that names the rule and says why:
//
//   Anti-slop-growth: no-module-mocking +3 -- projectService split into two modules
//   Anti-slop-growth: suppressions +2 -- new HTTP boundary validates raw JSON
//
// Moving code changes fingerprints but not totals, so refactors pass freely.

import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  parseGrowthAllowances as parseAllowances,
  runBaselineGrowthCheck,
  totalsGrowth,
} from "./baseline-growth.mjs";
export { uncoveredGrowth } from "./baseline-growth.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = ".anti-slop-baseline.json";
export const SUPPRESSIONS_KEY = "suppressions";
function shortRule(rule) {
  return rule.replace(/^anti-slop\((.*)\)$/u, "$1");
}

/** Per-rule finding totals plus the reviewed suppression count. */
export function baselineTotals(baseline) {
  const totals = new Map();
  for (const [rule, count] of Object.entries(baseline?.totals ?? {})) {
    totals.set(shortRule(rule), Number(count) || 0);
  }
  const suppressions = (baseline?.suppressions ?? []).reduce(
    (sum, entry) => sum + (Number(entry.count) || 0),
    0,
  );
  totals.set(SUPPRESSIONS_KEY, suppressions);
  return totals;
}

export function baselineGrowth(base, current) {
  return totalsGrowth(baselineTotals(base), baselineTotals(current));
}

export function parseGrowthAllowances(messages) {
  return parseAllowances(messages, "Anti-slop-growth", shortRule);
}

export function runGrowthCheck() {
  return runBaselineGrowthCheck({
    root: ROOT,
    baselinePath: BASELINE,
    totals: baselineTotals,
    trailerName: "Anti-slop-growth",
    label: "Anti-slop growth",
    baseOverride: process.env.ANTI_SLOP_GROWTH_BASE,
    normalizeRule: shortRule,
  });
}

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invokedPath === import.meta.url) process.exitCode = runGrowthCheck();
