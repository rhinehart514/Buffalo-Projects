#!/usr/bin/env node
// Holds the server and domain TypeScript a PR touches to a coverage floor.
// `--run` first runs the tests that reach those files, measuring only them, and
// runs nothing when the PR touches none. The suite-wide thresholds in
// apps/web/vitest.config.ts need every test, so CI checks those nightly.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COVERAGE_PATH = path.join(
  ROOT,
  "apps/web/coverage/coverage-summary.json",
);

const NEW_FILE_FLOOR = {
  lines: 70,
  statements: 70,
  branches: 60,
  functions: 70,
};
const MODIFIED_FILE_FLOOR = {
  lines: 50,
  statements: 50,
  branches: 30,
  functions: 50,
};

// Every folder in src counts unless COVERAGE_EXCEPTIONS names it, so a new or
// renamed one is never skipped by accident.
const EXECUTABLE_PATH =
  /^apps\/web\/(?:proxy|app\/(?:api|mcp)\/.+|src\/.+)\.ts$/u;
const COVERAGE_EXCEPTIONS = [
  /(?:^|\/)__tests__\//u,
  /\.(?:test|spec)\.ts$/u,
  /(?:^|\/)types?\.ts$/iu,
  /Types\.ts$/u,
  /\/generated\//u,
  /^apps\/web\/src\/(?:cosmos|data|fonts|middleware|test|tokens|types)\//u,
];

export function isCoverageCandidate(filePath) {
  const normalized = filePath.replaceAll("\\", "/");
  return (
    EXECUTABLE_PATH.test(normalized) &&
    !COVERAGE_EXCEPTIONS.some((pattern) => pattern.test(normalized))
  );
}

/** Vitest arguments that measure `filePaths` with only the tests that import them. */
export function coverageRunArgs(filePaths) {
  const files = filePaths.map((filePath) =>
    filePath.replace(/^apps\/web\//u, ""),
  );
  return [
    "related",
    ...files,
    "--run",
    "--passWithNoTests",
    "--fileParallelism",
    "--coverage",
    "--coverage.reporter=json-summary",
    // `[id]` and `(public)` folders would otherwise read as glob patterns.
    ...files.map(
      (file) => `--coverage.include=${file.replace(/[()[\]{}!*?]/gu, "\\$&")}`,
    ),
    // A slice of the suite can't meet floors set for all of it.
    ...["lines", "statements", "branches", "functions"].map(
      (metric) => `--coverage.thresholds.${metric}=0`,
    ),
  ];
}

export function assessChangedCoverage(changes, coverageByPath) {
  const failures = [];
  for (const change of changes) {
    if (!isCoverageCandidate(change.path)) continue;

    const coverage = coverageByPath.get(change.path);
    if (!coverage) {
      failures.push(
        `${change.path}: no coverage record; exercise this public seam or add a documented generated/type-only exception`,
      );
      continue;
    }

    const floor = change.status === "A" ? NEW_FILE_FLOOR : MODIFIED_FILE_FLOOR;
    const misses = Object.entries(floor).flatMap(([metric, minimum]) => {
      const percentage = coverage[metric]?.pct;
      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
        return [
          `${metric}: expected a finite numeric percentage from 0 to 100`,
        ];
      }
      return percentage < minimum
        ? [`${metric} ${percentage}% < ${minimum}%`]
        : [];
    });
    if (misses.length > 0)
      failures.push(`${change.path}: ${misses.join("; ")}`);
  }
  return failures;
}

function parseChanges(baseSha) {
  const output = execFileSync(
    "git",
    [
      "diff",
      "--name-status",
      "--diff-filter=AM",
      "--find-renames",
      `${baseSha}...HEAD`,
    ],
    { cwd: ROOT, encoding: "utf8" },
  );
  return output
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [status, filePath] = line.split("\t");
      return { status, path: filePath };
    })
    .filter((change) => existsSync(path.join(ROOT, change.path)));
}

function runRelatedTests(filePaths) {
  rmSync(COVERAGE_PATH, { force: true });
  const web = ["--filter", "@buffalo/web"];
  for (const args of [
    [...web, "mcp:build:discovery"],
    [...web, "exec", "vitest", ...coverageRunArgs(filePaths)],
  ]) {
    execFileSync("pnpm", args, { cwd: ROOT, stdio: "inherit" });
  }
}

function loadCoverage() {
  if (!existsSync(COVERAGE_PATH)) {
    throw new Error(
      `Missing ${path.relative(ROOT, COVERAGE_PATH)}. Run the web Vitest suite with coverage first.`,
    );
  }
  const summary = JSON.parse(readFileSync(COVERAGE_PATH, "utf8"));
  return new Map(
    Object.entries(summary)
      .filter(([filePath]) => filePath !== "total")
      .map(([filePath, coverage]) => [
        path.relative(ROOT, filePath).replaceAll("\\", "/"),
        coverage,
      ]),
  );
}

function requestedBaseSha() {
  const argumentIndex = process.argv.indexOf("--base");
  return (
    (argumentIndex >= 0 ? process.argv[argumentIndex + 1] : undefined) ??
    process.env.COVERAGE_BASE_SHA
  );
}

function main() {
  const baseSha = requestedBaseSha();
  if (!baseSha) {
    throw new Error(
      "A comparison commit is required. Pass --base <sha> or COVERAGE_BASE_SHA.",
    );
  }

  const changes = parseChanges(baseSha);
  const candidates = changes.filter((change) =>
    isCoverageCandidate(change.path),
  );
  if (candidates.length === 0) {
    console.log("Changed-file coverage: no executable web TypeScript changed.");
    return;
  }

  if (process.argv.includes("--run")) {
    runRelatedTests(candidates.map((change) => change.path));
  }

  const failures = assessChangedCoverage(candidates, loadCoverage());
  if (failures.length > 0) {
    console.error("Changed-file coverage failed:");
    for (const failure of failures) console.error(`- ${failure}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `Changed-file coverage passed for ${candidates.length} executable file${candidates.length === 1 ? "" : "s"}.`,
  );
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
