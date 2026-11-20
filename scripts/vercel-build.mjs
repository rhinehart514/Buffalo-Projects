// The Vercel build (apps/web/vercel.json buildCommand).
//
//   build only  the default: the pre-push hook already ran typecheck, lint
//               and the unit suites, and `next build` still typechecks new
//               code (not a redeploy of a commit that built). Vercel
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

import { checkPlan } from "./check-plan.mjs";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

import { DATA_FILES } from "./snapshot-files.mjs";

export { DATA_FILES };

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
        "build-only default; local release checks are required separately; set BUFFALO_DEPLOY_GATE=full to run the suites here",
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
  return checkPlan("deploy", { workers, relatedTo });
}

// `next build` can exit 0 after the container's OOM killer takes one of its
// workers (11/5-11/8: five deploys "passed" in ~66s and Vercel then failed on
// a missing routes manifest). A step only passes if its outputs exist.
export function buildOutputs(env = process.env) {
  return [`apps/web/${env.NEXT_DIST_DIR || ".next"}/routes-manifest.json`];
}

// Next sizes its static-generation workers by core count, and a Vercel build
// container can report the host's cores rather than its 8 GB share. From
// 11/6 every deploy was OOM-killed, so the wrapper sizes them by memory too.
export function buildMachine(
  cpus = os.availableParallelism(),
  memoryBytes = process.constrainedMemory?.() || os.totalmem(),
) {
  const workers = testWorkers(cpus, memoryBytes);
  const gb = (memoryBytes / 1024 ** 3).toFixed(1);
  return {
    workers,
    summary: `vercel-build: ${cpus} cpus, ${gb} GB memory; next build uses ${workers} workers.`,
  };
}

export const BUILD_STEP = {
  name: "production build",
  run: ["pnpm", ["--filter", "@buffalo/web", "build"]],
  env: { NEXT_BUILD_CPUS: String(buildMachine().workers) },
  outputs: buildOutputs(),
  retryOnMemory: true,
};

/**
 * Next's own type check is the build's heaviest step: 11/20 the 8 GB
 * container killed it on a commit that had built the night before. Run it
 * only on code no check has seen yet. The full gate already ran `typecheck`,
 * and a data-only or same-commit redeploy (the refresh's deploy hook) ships
 * code that already passed. Anything else keeps Next's check as the net
 * behind the pre-push hook.
 */
export function nextTypecheck(env, plan) {
  if (plan.mode === "full") {
    return { skip: true, reason: "the gate's typecheck already ran" };
  }
  if (plan.mode === "data") {
    return { skip: true, reason: "the code already passed the gate" };
  }
  const previous = env.VERCEL_GIT_PREVIOUS_SHA ?? "";
  if (
    plan.mode === "build" &&
    SHA.test(previous) &&
    env.VERCEL_GIT_COMMIT_SHA === previous
  ) {
    return {
      skip: true,
      reason: `a redeploy of ${previous.slice(0, 9)}, which already built`,
    };
  }
  return { skip: false, reason: "new code, so next build checks types" };
}

/** The production build, told whether Next should skip its type check. */
export function buildStep(typecheck) {
  return typecheck.skip
    ? {
        ...BUILD_STEP,
        env: { ...BUILD_STEP.env, BUFFALO_SKIP_NEXT_TYPECHECK: "1" },
      }
    : BUILD_STEP;
}


export function stepFailure(step, result, exists = existsSync) {
  if (result.signal) return `killed by ${result.signal}`;
  if (result.status !== 0) return `exited ${result.status}`;
  const missing = (step.outputs ?? []).filter(
    (file) => !exists(resolve(ROOT, file)),
  );
  return missing.length
    ? `exited 0 but did not write ${missing.join(", ")} (often a worker killed for memory; check the build system report below)`
    : null;
}

// The 8 GB container sits near its limit: 11/20 the same commit that built at
// 20:05 the night before was OOM-killed in the type check, and production kept
// serving yesterday's jobs. A memory kill is not a code failure, so the
// production build gets one more try with one worker fewer.
export function memoryRetry(step, failure) {
  if (!step.retryOnMemory || failure === null) return null;
  const memory =
    failure === "killed by SIGKILL" || failure.startsWith("exited 0 but");
  if (!memory) return null;
  const workers = Math.max(1, Number(step.env?.NEXT_BUILD_CPUS ?? 2) - 1);
  return {
    ...step,
    name: `${step.name} (retry)`,
    retryOnMemory: false,
    env: { ...step.env, NEXT_BUILD_CPUS: String(workers) },
  };
}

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
    env: {
      ...(step.isolated ? scrubbedEnv(process.env) : process.env),
      ...step.env,
    },
    stdio: "inherit",
  });
  const ms = Date.now() - started;
  const failure = stepFailure(step, result);
  const ok = failure === null;
  process.stdout.write(
    `--- ${ok ? "PASS" : `FAIL (${failure})`} ${step.name} in ${format(ms)}\n`,
  );
  const retry = memoryRetry(step, failure);
  if (retry) return [{ name: step.name, ok, ms }, ...runStep(retry)];
  return [{ name: step.name, ok, ms }];
}

function main() {
  const args = new Set(process.argv.slice(2));
  const plan = planGate(process.env, gitDiff);
  process.stdout.write(`vercel-build: ${plan.mode} gate (${plan.reason}).\n`);
  process.stdout.write(`${buildMachine().summary}\n`);
  const typecheck = nextTypecheck(process.env, plan);
  process.stdout.write(
    `vercel-build: Next's type check ${typecheck.skip ? "skipped" : "runs"} (${typecheck.reason}).\n`,
  );
  if (args.has("--plan")) return;

  const steps = [
    ...(plan.mode === "full"
      ? gateSteps(testWorkers(), plan.relatedTo ?? null)
      : []),
    ...(args.has("--gate-only") ? [] : [buildStep(typecheck)]),
  ];
  const started = Date.now();
  const results = [];
  for (const step of steps) {
    const attempts = runStep(step);
    results.push(...attempts);
    if (!attempts.at(-1).ok) break;
  }
  process.stdout.write("\nvercel-build summary\n");
  for (const result of results) {
    process.stdout.write(
      `  ${result.ok ? "PASS" : "FAIL"}  ${result.name.padEnd(20)} ${format(result.ms).padStart(6)}\n`,
    );
  }
  const failed = results.at(-1)?.ok === false ? results.at(-1) : null;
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
