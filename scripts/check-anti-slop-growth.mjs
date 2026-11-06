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

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = ".anti-slop-baseline.json";
export const SUPPRESSIONS_KEY = "suppressions";
const TRAILER_PATTERN =
  /^Anti-slop-growth:\s*(?:anti-slop\()?([a-z0-9-]+)\)?\s+\+(\d+)\s+--\s+(\S.*)$/gimu;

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
  const before = baselineTotals(base);
  const growth = [];
  for (const [key, count] of baselineTotals(current)) {
    const delta = count - (before.get(key) ?? 0);
    if (delta > 0)
      growth.push({ key, from: before.get(key) ?? 0, to: count, delta });
  }
  return growth.sort((a, b) => a.key.localeCompare(b.key));
}

export function parseGrowthAllowances(messages) {
  const allowances = new Map();
  for (const message of messages) {
    for (const match of message.matchAll(TRAILER_PATTERN)) {
      const key = match[1].toLowerCase();
      allowances.set(key, (allowances.get(key) ?? 0) + Number(match[2]));
    }
  }
  return allowances;
}

export function uncoveredGrowth(growth, allowances) {
  return growth.filter(
    (entry) => (allowances.get(entry.key) ?? 0) < entry.delta,
  );
}

function git(args) {
  const result = spawnSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
  return result.status === 0 ? result.stdout : null;
}

function comparisonBase() {
  const override = process.env.ANTI_SLOP_GROWTH_BASE;
  if (override) return git(["rev-parse", override])?.trim() ?? null;
  for (const candidate of ["origin/main", "main"]) {
    const base = git(["merge-base", "HEAD", candidate])?.trim();
    if (base) return base;
  }
  return null;
}

export function runGrowthCheck() {
  const base = comparisonBase();
  if (!base) {
    process.stdout.write(
      "Anti-slop growth: no main to compare with; skipped.\n",
    );
    return 0;
  }
  const baseText = git(["show", `${base}:${BASELINE}`]);
  if (!baseText) {
    process.stdout.write(
      `Anti-slop growth: ${base.slice(0, 9)} has no baseline; skipped.\n`,
    );
    return 0;
  }
  const growth = baselineGrowth(
    JSON.parse(baseText),
    JSON.parse(readFileSync(resolve(ROOT, BASELINE), "utf8")),
  );
  if (growth.length === 0) {
    process.stdout.write(
      `Anti-slop growth: no totals above ${base.slice(0, 9)}.\n`,
    );
    return 0;
  }
  const log = git(["log", "--format=%B%x00", `${base}..HEAD`]) ?? "";
  const allowances = parseGrowthAllowances(log.split("\0"));
  const uncovered = uncoveredGrowth(growth, allowances);
  for (const entry of growth) {
    const status = uncovered.includes(entry) ? "NOT EXPLAINED" : "explained";
    process.stdout.write(
      `Anti-slop growth: ${entry.key} ${entry.from} -> ${entry.to} (+${entry.delta}, ${status})\n`,
    );
  }
  if (uncovered.length === 0) return 0;
  process.stderr.write(
    [
      "",
      "Baseline totals rose above main. Remove the new findings, or explain each",
      "increase with a trailer on a commit in this branch, for example:",
      ...uncovered.map(
        (entry) =>
          `  Anti-slop-growth: ${entry.key} +${entry.delta} -- <why this is the right trade>`,
      ),
      "",
    ].join("\n"),
  );
  return 1;
}

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invokedPath === import.meta.url) process.exitCode = runGrowthCheck();
