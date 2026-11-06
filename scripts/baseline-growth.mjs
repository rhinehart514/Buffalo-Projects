import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Compare per-rule totals, allowing removals and count-preserving moves. */
export function totalsGrowth(before, current) {
  return [...current]
    .map(([key, to]) => {
      const from = before.get(key) ?? 0;
      return { key, from, to, delta: to - from };
    })
    .filter(({ delta }) => delta > 0)
    .sort((a, b) => a.key.localeCompare(b.key));
}

export function parseGrowthAllowances(
  messages,
  trailerName,
  normalizeRule = (rule) => rule,
) {
  const escapedName = trailerName.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const pattern = new RegExp(
    `^${escapedName}:[ \\t]*([a-z0-9-]+(?:\\([a-z0-9-]+\\))?)[ \\t]+\\+(\\d+)[ \\t]+--[ \\t]+(\\S[^\\r\\n]*)$`,
    "gimu",
  );
  const allowances = new Map();
  for (const message of messages) {
    for (const match of message.matchAll(pattern)) {
      const key = normalizeRule(match[1].toLowerCase());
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

function git(root, args) {
  const result = spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
  return result.status === 0 ? result.stdout : null;
}

function comparisonBase(root, override) {
  if (override) return git(root, ["rev-parse", "--verify", override])?.trim();
  for (const candidate of ["origin/main", "main"]) {
    const base = git(root, ["merge-base", "HEAD", candidate])?.trim();
    if (base) return base;
  }
  return null;
}

/** Run against the working baseline, using explanations only from branch commits. */
export function runBaselineGrowthCheck({
  root,
  baselinePath,
  totals,
  trailerName,
  label,
  baseOverride,
  normalizeRule,
}) {
  const base = comparisonBase(root, baseOverride);
  if (!base) {
    if (baseOverride) {
      process.stderr.write(
        `${label}: invalid comparison base ${baseOverride}.\n`,
      );
      return 1;
    }
    process.stdout.write(`${label}: no main to compare with; SKIP.\n`);
    return 0;
  }
  const baseText = git(root, ["show", `${base}:${baselinePath}`]);
  if (!baseText) {
    process.stdout.write(
      `${label}: ${base.slice(0, 9)} has no baseline; SKIP.\n`,
    );
    return 0;
  }
  const growth = totalsGrowth(
    totals(JSON.parse(baseText)),
    totals(JSON.parse(readFileSync(resolve(root, baselinePath), "utf8"))),
  );
  if (growth.length === 0) {
    process.stdout.write(`${label}: no totals above ${base.slice(0, 9)}.\n`);
    return 0;
  }
  const log = git(root, ["log", "--format=%B%x00", `${base}..HEAD`]);
  if (log === null) throw new Error(`${label}: could not read branch commits`);
  const allowances = parseGrowthAllowances(
    log.split("\0"),
    trailerName,
    normalizeRule,
  );
  const uncovered = uncoveredGrowth(growth, allowances);
  for (const entry of growth) {
    const status = uncovered.includes(entry) ? "NOT EXPLAINED" : "explained";
    process.stdout.write(
      `${label}: ${entry.key} ${entry.from} -> ${entry.to} (+${entry.delta}, ${status})\n`,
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
          `  ${trailerName}: ${entry.key} +${entry.delta} -- <why this is the right trade>`,
      ),
      "",
    ].join("\n"),
  );
  return 1;
}
