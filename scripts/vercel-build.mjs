// The Vercel build (apps/web/vercel.json buildCommand).
//
//   build only  the default: the pre-push hook already ran typecheck, lint
//               and the unit suites, and `next build` still typechecks. Vercel
//               bills build CPU minutes, and rerunning the suites here doubled
//               every deploy (10/28: builds were ~79% of the Vercel bill).
//   full gate   BUFFALO_DEPLOY_GATE=full (a Vercel environment variable):
//               typecheck, lint, script tests, web and package unit tests,
//               then the production build (previews with a previous good
//               deployment run only the unit tests related to the change)
//   data only   under the full gate, the production build alone when
//               everything since the last successful deployment is the
//               refresh's snapshot files
//
// The data-only path needs VERCEL_GIT_PREVIOUS_SHA, which Vercel only exposes
// when an Ignored Build Step is configured (vercel.json ignoreCommand
// "exit 1": always build).
//
// BUFFALO_DEPLOY_GATE=off still skips the gate explicitly; the build log says so.
//
// Usage: node scripts/vercel-build.mjs [--gate-only] [--plan]

import { spawnSync } from "node:child_process";
import os from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** What scripts/refresh-data.sh commits; keep the two lists in step. */
export const DATA_FILES = [
  "apps/web/src/data/jobs-snapshot.json",
  "apps/web/src/data/job-descriptions.json",
  "apps/web/src/data/buffalo-events.json",
  "apps/web/src/data/first-seen.json",
  "apps/web/src/data/job-history.json",
  "apps/web/src/data/job-redirects.json",
];

const SHA = /^[0-9a-f]{40}$/u;

export function isDataOnly(files) {
  return files.length > 0 && files.every((file) => DATA_FILES.includes(file));
}

/**
 * Decide which gate this build runs. `diff(from, to)` returns the changed
 * paths, or null when git can't answer (a shallow clone without `from`).
 */
export function planGate(env, diff) {
  if (env.BUFFALO_DEPLOY_GATE === "off") {
    return {
      mode: "off",
      reason: "BUFFALO_DEPLOY_GATE=off: skipping the gate for this deploy",
    };
  }
  if (env.BUFFALO_DEPLOY_GATE !== "full") {
    return {
      mode: "build",
      reason:
        "pre-push already ran the suites and next build typechecks; set BUFFALO_DEPLOY_GATE=full to rerun them here",
    };
  }
  const previous = env.VERCEL_GIT_PREVIOUS_SHA ?? "";
  const current = env.VERCEL_GIT_COMMIT_SHA || "HEAD";
  if (!SHA.test(previous)) {
    return {
      mode: "full",
      reason: "no previous successful deployment to compare with",
    };
  }
  // The refresh publishes snapshots to the store and redeploys the same
  // commit through the deploy hook: that code already passed this gate.
  if (current === previous) {
    return {
      mode: "data",
      reason: `a redeploy of ${previous.slice(0, 9)}, which already passed the gate`,
    };
  }
  const files = diff(previous, current);
  if (files !== null && files.length === 0) {
    return {
      mode: "data",
      reason: `nothing changed since ${previous.slice(0, 9)}, which already passed the gate`,
    };
  }
  if (files === null) {
    return {
      mode: "full",
      reason: `the previous deployment ${previous.slice(0, 9)} is not in this clone`,
    };
  }
  if (!isDataOnly(files)) {
    // Production always runs every test. A preview only needs feedback, so it
    // runs the tests related to what changed since its branch's last good
    // deployment (Vitest reruns everything when a config or package.json
    // changed).
    const preview = env.VERCEL_ENV === "preview";
    return {
      mode: "full",
      relatedTo: preview ? previous : null,
      reason: `${files.length} changed files since ${previous.slice(0, 9)}, not only snapshots${preview ? "; preview: related tests only" : ""}`,
    };
  }
  return {
    mode: "data",
    reason: `only the refresh snapshots changed since ${previous.slice(0, 9)}`,
  };
}

// Variables the test processes may see. On Vercel the build environment holds
// production secrets (mail, Firebase Admin, Upstash); unit tests must never
// see them, so everything else is dropped rather than denylisted.
const PASS_THROUGH = new Set([
  "PATH",
  "HOME",
  "USER",
  "SHELL",
  "TMPDIR",
  "TMP",
  "TEMP",
  "LANG",
  "LC_ALL",
  "TERM",
  "COLORTERM",
  "FORCE_COLOR",
  "NO_COLOR",
  "MISE_DATA_DIR",
  "MISE_CONFIG_DIR",
]);
const PASS_THROUGH_PREFIXES = ["npm_config_", "COREPACK_", "PNPM_"];

export function scrubbedEnv(env) {
  const clean = {};
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) continue;
    if (
      PASS_THROUGH.has(key) ||
      PASS_THROUGH_PREFIXES.some((prefix) => key.startsWith(prefix))
    ) {
      clean[key] = value;
    }
  }
  return { ...clean, CI: "1", TZ: env.TZ ?? "UTC" };
}

/**
 * Vitest defaults to one worker per core less one; a Vercel build container
 * can report the host's cores, so cap workers by memory too (~1.5 GB each,
 * leaving room for the main process).
 */
export function testWorkers(
  cpus = os.availableParallelism(),
  memoryBytes = process.constrainedMemory?.() || os.totalmem(),
) {
  const byMemory = Math.floor((memoryBytes / 1024 ** 3 - 1) / 1.5);
  return Math.max(1, Math.min(cpus - 1 || 1, byMemory));
}

export function gateSteps(workers = testWorkers(), relatedTo = null) {
  const related = relatedTo
    ? ["--changed", relatedTo, "--passWithNoTests"]
    : [];
  return [
    { name: "typecheck", run: ["pnpm", ["typecheck"]] },
    { name: "lint", run: ["pnpm", ["lint"]] },
    { name: "script tests", run: ["pnpm", ["test:scripts"]], isolated: true },
    {
      name: "web unit tests",
      run: [
        "pnpm",
        [
          "--filter",
          "@buffalo/web",
          "exec",
          "vitest",
          "run",
          "--fileParallelism",
          `--maxWorkers=${workers}`,
          "--minWorkers=1",
          ...related,
        ],
      ],
      isolated: true,
    },
    {
      name: "package unit tests",
      run: [
        "pnpm",
        [
          "exec",
          "vitest",
          "run",
          "--config",
          "vitest.packages.config.ts",
          `--maxWorkers=${workers}`,
          "--minWorkers=1",
        ],
      ],
      isolated: true,
    },
  ];
}

export const BUILD_STEP = {
  name: "production build",
  run: ["pnpm", ["--filter", "@buffalo/web", "build"]],
};

function gitDiff(from, to) {
  const exists = spawnSync("git", ["cat-file", "-e", `${from}^{commit}`], {
    cwd: ROOT,
  });
  if (exists.status !== 0) return null;
  const result = spawnSync("git", ["diff", "--name-only", from, to], {
    cwd: ROOT,
    encoding: "utf8",
  });
  if (result.status !== 0) return null;
  return result.stdout.split("\n").filter(Boolean);
}

function format(ms) {
  const seconds = Math.round(ms / 1000);
  return seconds >= 60
    ? `${Math.floor(seconds / 60)}m${String(seconds % 60).padStart(2, "0")}s`
    : `${seconds}s`;
}

function runStep(step) {
  process.stdout.write(`\n=== vercel-build: ${step.name} ===\n`);
  const started = Date.now();
  const [command, args] = step.run;
  const result = spawnSync(command, args, {
    cwd: ROOT,
    env: step.isolated ? scrubbedEnv(process.env) : process.env,
    stdio: "inherit",
  });
  const ms = Date.now() - started;
  const ok = result.status === 0;
  process.stdout.write(
    `--- ${ok ? "PASS" : "FAIL"} ${step.name} in ${format(ms)}\n`,
  );
  return { name: step.name, ok, ms };
}

function main() {
  const args = new Set(process.argv.slice(2));
  const plan = planGate(process.env, gitDiff);
  process.stdout.write(`vercel-build: ${plan.mode} gate (${plan.reason}).\n`);
  if (args.has("--plan")) return;

  const steps = [
    ...(plan.mode === "full"
      ? gateSteps(testWorkers(), plan.relatedTo ?? null)
      : []),
    ...(args.has("--gate-only") ? [] : [BUILD_STEP]),
  ];
  const started = Date.now();
  const results = [];
  for (const step of steps) {
    const result = runStep(step);
    results.push(result);
    if (!result.ok) break;
  }
  process.stdout.write("\nvercel-build summary\n");
  for (const result of results) {
    process.stdout.write(
      `  ${result.ok ? "PASS" : "FAIL"}  ${result.name.padEnd(20)} ${format(result.ms).padStart(6)}\n`,
    );
  }
  const failed = results.find((result) => !result.ok);
  if (failed) {
    process.stderr.write(
      `\nvercel-build: ${failed.name} failed, so this deployment stops here and Vercel keeps serving the last good one. Reproduce with \`pnpm verify:quick\`.\n`,
    );
    process.exitCode = 1;
    return;
  }
  process.stdout.write(
    `\nvercel-build: passed in ${format(Date.now() - started)}.\n`,
  );
}

const invokedPath = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : null;
if (invokedPath === import.meta.url) main();
