import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  BUILD_STEP,
  buildMachine,
  buildStep,
  buildOutputs,
  stepFailure,
  DATA_FILES,
  gateSteps,
  isDataOnly,
  memoryRetry,
  nextTypecheck,
  planGate,
  scrubbedEnv,
  testWorkers,
} from "./vercel-build.mjs";

const PREVIOUS = "a".repeat(40);
const CURRENT = "b".repeat(40);
const ENV = {
  BUFFALO_DEPLOY_GATE: "full",
  VERCEL_GIT_PREVIOUS_SHA: PREVIOUS,
  VERCEL_GIT_COMMIT_SHA: CURRENT,
};

test("a build with no previous deployment runs the full gate", () => {
  const plan = planGate({ ...ENV, VERCEL_GIT_PREVIOUS_SHA: undefined }, () => {
    throw new Error("must not diff");
  });
  assert.equal(plan.mode, "full");
});

test("a previous deployment missing from the shallow clone runs the full gate", () => {
  const plan = planGate(ENV, () => null);
  assert.equal(plan.mode, "full");
  assert.match(plan.reason, /not in this clone/);
});

test("only the refresh's snapshot files skip the tests", () => {
  const calls = [];
  const plan = planGate(ENV, (from, to) => {
    calls.push([from, to]);
    return DATA_FILES.slice(0, 2);
  });
  assert.equal(plan.mode, "data");
  assert.deepEqual(calls, [[PREVIOUS, CURRENT]]);
});

test("a deploy-hook redeploy of the last good commit skips the tests", () => {
  const plan = planGate({ ...ENV, VERCEL_GIT_COMMIT_SHA: PREVIOUS }, () => {
    throw new Error("must not diff");
  });
  assert.equal(plan.mode, "data");
  assert.match(plan.reason, /redeploy/);
});

test("no changed files since the last good deployment skips the tests", () => {
  const plan = planGate(ENV, () => []);
  assert.equal(plan.mode, "data");
});

test("any code change since the last good deployment runs the full gate", () => {
  // A data commit on top of a merge whose build failed must still test it.
  const plan = planGate(ENV, () => [
    "apps/web/src/data/jobs-snapshot.json",
    "apps/web/app/page.tsx",
  ]);
  assert.equal(plan.mode, "full");
});

test("production runs every test; a preview runs the related ones", () => {
  const code = () => ["apps/web/app/page.tsx"];
  const production = planGate({ ...ENV, VERCEL_ENV: "production" }, code);
  assert.equal(production.relatedTo, null);
  assert.ok(!gateSteps(3)[3].run[1].includes("--changed"));

  const preview = planGate({ ...ENV, VERCEL_ENV: "preview" }, code);
  assert.equal(preview.mode, "full");
  assert.equal(preview.relatedTo, PREVIOUS);
  const web = gateSteps(3, PREVIOUS)[3].run[1];
  assert.deepEqual(web.slice(-3), ["--changed", PREVIOUS, "--passWithNoTests"]);
});

test("an empty file list is not a data-only change set", () => {
  // planGate treats an empty diff as a redeploy of code that already passed
  // (its unit tests run with a scrubbed environment, so they cannot change);
  // isDataOnly itself still needs at least one snapshot file.
  assert.equal(isDataOnly([]), false);
});

test("a malformed previous SHA is ignored rather than passed to git", () => {
  const plan = planGate(
    { ...ENV, VERCEL_GIT_PREVIOUS_SHA: "--output=x" },
    () => {
      throw new Error("must not diff");
    },
  );
  assert.equal(plan.mode, "full");
});

test("without BUFFALO_DEPLOY_GATE=full the deploy only builds", () => {
  const mustNotDiff = () => {
    throw new Error("must not diff");
  };
  for (const gate of [undefined, "", "0", "on"]) {
    assert.equal(
      planGate({ ...ENV, BUFFALO_DEPLOY_GATE: gate }, mustNotDiff).mode,
      "build",
    );
  }
  assert.equal(
    planGate({ BUFFALO_DEPLOY_GATE: "off" }, mustNotDiff).mode,
    "off",
  );
});

test("the data files match what the refresh commits", () => {
  const refresh = readFileSync(
    new URL("./refresh-data.sh", import.meta.url),
    "utf8",
  );
  assert.match(refresh, /node scripts\/snapshot-files\.mjs/u);
  assert.deepEqual(
    DATA_FILES,
    Object.values(
      JSON.parse(
        readFileSync(
          new URL("../apps/web/src/data/snapshotFiles.json", import.meta.url),
          "utf8",
        ),
      ),
    ).map((file) => `apps/web/src/data/${file}`),
  );
});

test("tests never see production secrets or Vercel's environment", () => {
  const env = scrubbedEnv({
    PATH: "/usr/bin",
    HOME: "/home/x",
    npm_config_user_agent: "pnpm",
    RESEND_API_KEY: "re_live",
    FIREBASE_SERVICE_ACCOUNT_BASE64: "secret",
    UPSTASH_REDIS_REST_URL: "https://live.upstash.io",
    VERCEL_ENV: "production",
    NODE_ENV: "production",
    ORGANIZATION_EMULATOR_JOURNEY: "1",
  });
  assert.deepEqual(env, {
    PATH: "/usr/bin",
    HOME: "/home/x",
    npm_config_user_agent: "pnpm",
    CI: "1",
    TZ: "UTC",
  });
});

test("the gate runs typecheck, lint and every unit suite before the build", () => {
  const names = gateSteps(3).map((step) => step.name);
  assert.deepEqual(names, [
    "typecheck",
    "lint",
    "script tests",
    "web unit tests",
    "package unit tests",
  ]);
  for (const step of gateSteps(3).filter((s) => s.name.includes("tests"))) {
    assert.equal(step.isolated, true, `${step.name} runs with a scrubbed env`);
  }
  assert.ok(gateSteps(3)[3].run[1].includes("--maxWorkers=3"));
  assert.deepEqual(BUILD_STEP.run, [
    "pnpm",
    ["--filter", "@buffalo/web", "build"],
  ]);
});

test("test workers are capped by memory as well as cores", () => {
  const GB = 1024 ** 3;
  assert.equal(testWorkers(4, 8 * GB), 3);
  assert.equal(testWorkers(32, 8 * GB), 4);
  assert.equal(testWorkers(1, 64 * GB), 1);
  assert.equal(testWorkers(8, 1 * GB), 1);
});

test("vercel.json builds through this script and exposes the previous SHA", () => {
  const config = JSON.parse(
    readFileSync(new URL("../apps/web/vercel.json", import.meta.url), "utf8"),
  );
  assert.equal(config.buildCommand, "node ../../scripts/vercel-build.mjs");
  // Any ignoreCommand exposes VERCEL_GIT_PREVIOUS_SHA; exit 1 always builds.
  assert.equal(config.ignoreCommand, "exit 1");
  // Only main deploys; branches get no preview builds (10/28: builds are
  // most of the Vercel bill).
  assert.deepEqual(config.git.deploymentEnabled, { "*": false, main: true });
});

test("a build that exits 0 without its routes manifest fails", () => {
  const ok = { status: 0, signal: null };
  assert.equal(
    stepFailure(BUILD_STEP, ok, () => true),
    null,
  );
  assert.match(
    stepFailure(BUILD_STEP, ok, () => false),
    /routes-manifest\.json/,
  );
  assert.equal(
    stepFailure(BUILD_STEP, { status: null, signal: "SIGKILL" }),
    "killed by SIGKILL",
  );
  assert.equal(
    stepFailure(BUILD_STEP, { status: 1, signal: null }),
    "exited 1",
  );
});

test("the build output follows NEXT_DIST_DIR", () => {
  assert.deepEqual(buildOutputs({}), ["apps/web/.next/routes-manifest.json"]);
  assert.deepEqual(buildOutputs({ NEXT_DIST_DIR: ".next-x" }), [
    "apps/web/.next-x/routes-manifest.json",
  ]);
});

test("next build workers are capped by an 8 GB container that reports host cores", () => {
  const machine = buildMachine(64, 8 * 1024 ** 3);
  assert.equal(machine.workers, 4);
  assert.match(
    machine.summary,
    /64 cpus, 8\.0 GB memory; next build uses 4 workers/,
  );
  assert.equal(BUILD_STEP.env.NEXT_BUILD_CPUS, String(buildMachine().workers));
});

test("a production build killed for memory gets one retry with a worker fewer", () => {
  const step = { ...BUILD_STEP, env: { NEXT_BUILD_CPUS: "3" } };
  const missing = stepFailure(step, { status: 0, signal: null }, () => false);
  const retry = memoryRetry(step, missing);
  assert.equal(retry.env.NEXT_BUILD_CPUS, "2");
  assert.equal(retry.retryOnMemory, false);
  assert.equal(memoryRetry(retry, missing), null);
  assert.equal(memoryRetry(step, "killed by SIGKILL").env.NEXT_BUILD_CPUS, "2");
  assert.equal(
    memoryRetry({ ...step, env: { NEXT_BUILD_CPUS: "1" } }, "killed by SIGKILL")
      .env.NEXT_BUILD_CPUS,
    "1",
  );
});

test("a real build failure or a passing build is not retried", () => {
  assert.equal(memoryRetry(BUILD_STEP, "exited 1"), null);
  assert.equal(memoryRetry(BUILD_STEP, null), null);
  assert.equal(memoryRetry({ name: "typecheck" }, "killed by SIGKILL"), null);
});

test("Next skips its type check only on code that was already checked", () => {
  const redeploy = { VERCEL_GIT_PREVIOUS_SHA: PREVIOUS, VERCEL_GIT_COMMIT_SHA: PREVIOUS };
  const fresh = { VERCEL_GIT_PREVIOUS_SHA: PREVIOUS, VERCEL_GIT_COMMIT_SHA: CURRENT };
  assert.equal(nextTypecheck(redeploy, planGate(redeploy, () => [])).skip, true);
  assert.equal(nextTypecheck(fresh, planGate(fresh, () => ["apps/web/x.ts"])).skip, false);
  assert.equal(nextTypecheck({}, planGate({}, () => null)).skip, false);
  assert.equal(nextTypecheck(ENV, { mode: "full" }).skip, true);
  assert.equal(nextTypecheck(ENV, { mode: "data" }).skip, true);
  assert.equal(
    nextTypecheck({ BUFFALO_DEPLOY_GATE: "off", ...redeploy }, { mode: "off" }).skip,
    false,
  );
});

test("the skip reaches next build and survives a memory retry", () => {
  const skipped = buildStep({ skip: true });
  assert.equal(skipped.env.BUFFALO_SKIP_NEXT_TYPECHECK, "1");
  assert.equal(skipped.env.NEXT_BUILD_CPUS, BUILD_STEP.env.NEXT_BUILD_CPUS);
  assert.equal(
    memoryRetry(skipped, "killed by SIGKILL").env.BUFFALO_SKIP_NEXT_TYPECHECK,
    "1",
  );
  assert.equal(buildStep({ skip: false }).env.BUFFALO_SKIP_NEXT_TYPECHECK, undefined);
  const config = readFileSync(
    new URL("../apps/web/next.config.mjs", import.meta.url),
    "utf8",
  );
  assert.match(config, /ignoreBuildErrors: process\.env\.BUFFALO_SKIP_NEXT_TYPECHECK === "1"/u);
});
