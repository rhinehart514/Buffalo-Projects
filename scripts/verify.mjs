#!/usr/bin/env node
// Run this local gate before merging to main; every main update deploys to App Hosting.
//
//   pnpm verify        full gate: audit, check:deep, changed-file coverage,
//                      production build, public and analytics E2E
//   pnpm verify:quick  typecheck, lint, unit tests (no coverage)
//
// Flags: --no-audit, --no-deep, --no-coverage, --no-build, --no-e2e,
// --keep-going, --strict (a SKIP fails the run; CI uses it), --shard=N/M (one
// slice of the E2E suite; CI splits it across runners).
// Steps whose infrastructure is missing (network, Java, Playwright Chromium)
// are reported as SKIP with the reason; anything else that fails is FAIL and
// the command exits non-zero.

import { checkPlan } from "./check-plan.mjs";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const quick = args.has("--quick");
const keepGoing = args.has("--keep-going");
const strict = args.has("--strict");
const shard = [...args].find((arg) => /^--shard=\d+\/\d+$/u.test(arg));
const shardArgs = shard ? [shard] : [];

// Synthetic public Firebase configuration keeps verification independent of live keys.
const SYNTHETIC_PUBLIC_ENV = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "AIzaSyCiSyntheticCiKey00000000000000000",
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "buffalo-projects-ci.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "buffalo-projects-ci",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "buffalo-projects-ci.appspot.com",
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "123456789012",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:123456789012:web:ci000000000000000000",
  NEXT_PUBLIC_SITE_URL: "https://buffalo-projects-ci.invalid",
};
const ANALYTICS_ENV = {
  NEXT_PUBLIC_ENABLE_ANALYTICS: "true",
  NEXT_PUBLIC_ANALYTICS_ID: "G-9LTTRJB5YD",
};

// The bundled snapshot is weeks old; the build and E2E servers run as if it
// were an hour after it was published (apps/web/scripts/e2e-clock.mjs), so
// its postings are current to the pages under test.
function gateClockEnv() {
  const snapshot = JSON.parse(
    readFileSync(join(ROOT, "apps/web/src/data/jobs-snapshot.json"), "utf8"),
  );
  const at = new Date(Date.parse(snapshot.generatedAt) + 60 * 60 * 1000);
  const clock = join(ROOT, "apps/web/scripts/e2e-clock.mjs");
  // The federal funding APIs are slow and never decide the result.
  const offline = join(ROOT, "apps/web/scripts/gate-offline.mjs");
  return {
    E2E_CLOCK_AT: at.toISOString(),
    NODE_OPTIONS: [
      process.env.NODE_OPTIONS,
      `--import=${clock}`,
      `--import=${offline}`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

// Next and verify-env.mjs fill only unset variables. Blank .env.local keys so
// live credentials cannot reach the verification build or E2E servers.
function blankLocalSecrets() {
  const blanked = {};
  for (const file of [".env.local", "apps/web/.env.local"]) {
    const path = join(ROOT, file);
    if (!existsSync(path)) continue;
    for (const key of Object.keys(parseEnv(readFileSync(path, "utf8")))) {
      blanked[key] = "";
    }
  }
  return blanked;
}

function capture(command, commandArgs) {
  const result = spawnSync(command, commandArgs, {
    cwd: ROOT,
    encoding: "utf8",
  });
  return result.status === 0 ? result.stdout.trim() : null;
}

function coverageBase() {
  const head = capture("git", ["rev-parse", "HEAD"]);
  const base =
    capture("git", ["merge-base", "HEAD", "origin/main"]) ??
    capture("git", ["merge-base", "HEAD", "main"]);
  // On main itself (or a branch with nothing new), judge the latest commit.
  if (!base || base === head) return capture("git", ["rev-parse", "HEAD^"]);
  return base;
}

function chromiumSkipReason() {
  const cache =
    process.env["PLAYWRIGHT_BROWSERS_PATH"] ??
    (process.platform === "darwin"
      ? join(homedir(), "Library", "Caches", "ms-playwright")
      : join(homedir(), ".cache", "ms-playwright"));
  const installed =
    existsSync(cache) &&
    readdirSync(cache).some((entry) => entry.startsWith("chromium"));
  return installed
    ? null
    : "Playwright Chromium is not installed (pnpm --filter @buffalo/web exec playwright install chromium).";
}

function javaSkipReason() {
  const java = spawnSync("java", ["-version"], { encoding: "utf8" });
  return java.status === 0
    ? null
    : "Java 21 is required for the Firestore emulator (brew install openjdk@21).";
}

function buildSkipReason() {
  return existsSync(join(ROOT, "apps/web/.next/standalone"))
    ? null
    : "No production build (run without --no-build).";
}

const pnpm = (...commandArgs) => ["pnpm", commandArgs];

const QUICK_STEPS = checkPlan("quick");

const FULL_STEPS = [
  {
    name: "production dependency audit",
    enabled: !args.has("--no-audit"),
    run: pnpm("audit", "--prod", "--audit-level=moderate"),
    // Offline audits fail with a network error, not a finding.
    skipOnOutput:
      /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ERR_PNPM_AUDIT_BAD_RESPONSE/u,
  },
  {
    name: "deep release gate (check:deep)",
    enabled: !args.has("--no-deep"),
    run: pnpm("check:deep"),
  },
  {
    name: "changed-file coverage",
    enabled: !args.has("--no-coverage"),
    run: pnpm("test:coverage:changed"),
    env: () => ({ COVERAGE_BASE_SHA: coverageBase() ?? "" }),
  },
  {
    name: "production build",
    enabled: !args.has("--no-build"),
    run: pnpm("build"),
    env: () => ({
      TRACE_BESIDE_BUILD: "1",
      ...gateClockEnv(),
      ...blankLocalSecrets(),
      ...SYNTHETIC_PUBLIC_ENV,
      ...ANALYTICS_ENV,
    }),
  },
  {
    name: "public E2E (Chromium, Firestore emulator)",
    enabled: !args.has("--no-e2e"),
    skip: () => buildSkipReason() ?? chromiumSkipReason() ?? javaSkipReason(),
    run: pnpm(
      "--filter",
      "@buffalo/web",
      "exec",
      "firebase",
      "emulators:exec",
      "--config",
      "../../firebase.test.json",
      "--only",
      "firestore",
      "--project",
      "demo-buffalo-ci",
      ["pnpm test:e2e --reporter=line", ...shardArgs].join(" "),
    ),
    env: () => ({
      ...gateClockEnv(),
      ...blankLocalSecrets(),
      ...SYNTHETIC_PUBLIC_ENV,
      CI: "1",
      PLAYWRIGHT_USE_PRODUCTION_SERVER: "1",
      PLAYWRIGHT_PRESET_ANALYTICS_CONSENT: "denied",
      NEXT_PUBLIC_FIREBASE_EMULATOR: "1",
      FIRESTORE_EMULATOR_HOST: "127.0.0.1:8180",
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-buffalo-ci",
    }),
  },
  {
    name: "analytics consent E2E (Chromium)",
    enabled: !args.has("--no-e2e"),
    skip: () => buildSkipReason() ?? chromiumSkipReason(),
    run: pnpm(
      "--filter",
      "@buffalo/web",
      "test:e2e:analytics",
      "--reporter=line",
      ...shardArgs,
    ),
    env: () => ({
      ...gateClockEnv(),
      ...blankLocalSecrets(),
      ...SYNTHETIC_PUBLIC_ENV,
      ...ANALYTICS_ENV,
      CI: "1",
      PLAYWRIGHT_USE_PRODUCTION_SERVER: "1",
      NEXT_PUBLIC_FIREBASE_EMULATOR: "0",
    }),
  },
];

function runStep(step) {
  if (step.enabled === false)
    return { status: "SKIP", note: "disabled by flag" };
  const reason = step.skip?.();
  if (reason) return { status: "SKIP", note: reason };
  const [command, commandArgs] = step.run;
  const env = { ...process.env, ...step.env?.() };
  if (!step.skipOnOutput) {
    const result = spawnSync(command, commandArgs, {
      cwd: ROOT,
      env,
      stdio: "inherit",
    });
    return { status: result.status === 0 ? "PASS" : "FAIL" };
  }
  const result = spawnSync(command, commandArgs, {
    cwd: ROOT,
    env,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
  process.stdout.write(result.stdout ?? "");
  process.stderr.write(result.stderr ?? "");
  if (result.status === 0) return { status: "PASS" };
  return step.skipOnOutput.test(`${result.stdout}${result.stderr}`)
    ? { status: "SKIP", note: "registry unreachable; rerun when online" }
    : { status: "FAIL" };
}

function format(ms) {
  const seconds = Math.round(ms / 1000);
  return seconds >= 60
    ? `${Math.floor(seconds / 60)}m${String(seconds % 60).padStart(2, "0")}s`
    : `${seconds}s`;
}

const steps = quick ? QUICK_STEPS : FULL_STEPS;
const results = [];
const started = Date.now();
for (const step of steps) {
  process.stdout.write(`\n=== verify: ${step.name} ===\n`);
  const stepStarted = Date.now();
  const result = runStep(step);
  results.push({ ...result, name: step.name, ms: Date.now() - stepStarted });
  if (result.status === "SKIP") {
    process.stdout.write(`--- SKIP: ${result.note}\n`);
  }
  if (result.status === "FAIL" && !keepGoing) break;
}

const width = Math.max(...steps.map((step) => step.name.length));
process.stdout.write(`\nverify${quick ? ":quick" : ""} summary\n`);
for (const step of steps) {
  const result = results.find((entry) => entry.name === step.name);
  const status = result?.status ?? "NOT RUN";
  const time = result ? format(result.ms).padStart(6) : "";
  const note = result?.note ? `  ${result.note}` : "";
  process.stdout.write(
    `  ${status.padEnd(7)} ${step.name.padEnd(width)} ${time}${note}\n`,
  );
}
const skipped = results.filter((entry) => entry.status === "SKIP").length;
const infraSkips = results.filter(
  (entry) => entry.status === "SKIP" && entry.note !== "disabled by flag",
).length;
const failed =
  results.some((entry) => entry.status === "FAIL") ||
  (strict && infraSkips > 0);
process.stdout.write(
  `\n${failed ? "FAILED" : "PASSED"} in ${format(Date.now() - started)}${skipped ? ` (${skipped} skipped; see notes)` : ""}.\n`,
);
process.exitCode = failed ? 1 : 0;
