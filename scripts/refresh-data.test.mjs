import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const scripts = dirname(fileURLToPath(import.meta.url));
const home = mkdtempSync(join(tmpdir(), "refresh-switch-"));
after(() => rmSync(home, { recursive: true, force: true }));

function runLocal(envFile) {
  const workdir = join(home, "checkout");
  const result = spawnSync("bash", [join(scripts, "refresh-data-local.sh")], {
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      HOME: home,
      BUFFALO_REFRESH_ENV: envFile,
      BUFFALO_REFRESH_DIR: workdir,
      // Never reachable: the wrapper must stop before any git call.
      BUFFALO_REPO_URL: "https://invalid.example/none.git",
    },
  });
  return { ...result, workdir };
}

test("the Mac wrapper does nothing when the sandbox owns the refresh", () => {
  const envFile = join(home, "sandbox.env");
  writeFileSync(envFile, "REFRESH_RUNNER=sandbox\n");
  const { status, stdout, workdir } = runLocal(envFile);
  assert.equal(status, 0, stdout);
  assert.match(stdout, /Vercel Sandbox runs the refresh\. Nothing to do\./);
  assert.equal(existsSync(workdir), false, "no checkout was made");
  assert.equal(
    existsSync(`${workdir}.lock`),
    false,
    "the local lock was released",
  );
});

test("the Mac wrapper skips while another local refresh holds the lock", () => {
  const envFile = join(home, "mac.env");
  writeFileSync(envFile, "REFRESH_RUNNER=mac\n");
  const lock = join(home, "checkout.lock");
  mkdirSync(lock);
  try {
    const { status, stdout } = runLocal(envFile);
    assert.equal(status, 0);
    assert.match(stdout, /Another refresh is running/);
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
});

test("the Mac wrapper checks out main over the last run's modified snapshots", () => {
  const remote = join(home, "remote.git");
  const seed = join(home, "seed");
  const workdir = join(home, "dirty-checkout");
  const git = (cwd, ...args) => {
    const r = spawnSync("git", args, { cwd, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  git(home, "init", "--quiet", "--bare", "--initial-branch=main", remote);
  git(home, "init", "--quiet", "--initial-branch=main", seed);
  git(seed, "config", "user.email", "test@example.com");
  git(seed, "config", "user.name", "test");
  mkdirSync(join(seed, "scripts"));
  writeFileSync(join(seed, "scripts", "refresh-data.sh"), 'echo "entry ran"\n');
  writeFileSync(join(seed, "data.json"), "v1\n");
  git(seed, "add", ".");
  git(seed, "commit", "--quiet", "-m", "v1");
  git(seed, "push", "--quiet", remote, "main");
  git(home, "clone", "--quiet", remote, workdir);
  // The previous run rewrote the snapshot; main then changed the same file.
  writeFileSync(join(workdir, "data.json"), "rebuilt locally\n");
  writeFileSync(join(seed, "data.json"), "v2\n");
  git(seed, "commit", "--quiet", "-am", "v2");
  git(seed, "push", "--quiet", remote, "main");

  const envFile = join(home, "dirty.env");
  writeFileSync(envFile, "REFRESH_RUNNER=mac\n");
  const result = spawnSync("bash", [join(scripts, "refresh-data-local.sh")], {
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      HOME: home,
      BUFFALO_REFRESH_ENV: envFile,
      BUFFALO_REFRESH_DIR: workdir,
      BUFFALO_REPO_URL: remote,
    },
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /entry ran/);
  assert.equal(
    spawnSync("cat", [join(workdir, "data.json")], { encoding: "utf8" }).stdout,
    "v2\n",
  );
});

test("a failed source is recorded with its own output while the other runs on", () => {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    FAILED_SOURCES=""
    SOURCE_LOG_DIR="$(mktemp -d "$TMPDIR/sources-XXXXXX")"
    JOBS=success; EVENTS=success
    run_source jobs bash -c 'echo "fetching boards"; echo "Error: Greenhouse 503" >&2; exit 1' || JOBS=failure
    run_source events bash -c 'echo "events ok"' || EVENTS=failure
    echo "jobs=$JOBS events=$EVENTS failed=$FAILED_SOURCES"
    cat "$(failure_detail)"
  `;
  const result = spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    { encoding: "utf8", env: { PATH: process.env.PATH, TMPDIR: home } },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /jobs=failure events=success failed=jobs\n/);
  assert.match(
    result.stdout,
    /== jobs refresh output \(last lines\)\nfetching boards\nError: Greenhouse 503/,
  );
  assert.doesNotMatch(result.stdout, /== events refresh output/);
});

test("failing unit tests keep their output and don't stop the run", () => {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    SOURCE_LOG_DIR="$(mktemp -d "$TMPDIR/sources-XXXXXX")"
    TEST_FAILURE_FILE=""
    TESTS=success
    run_tests bash -c 'echo "FAIL src/queries/jobCollections.test.ts"; exit 1' || TESTS=failure
    echo "tests=$TESTS"
    cat "$TEST_FAILURE_FILE"
  `;
  const result = spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    { encoding: "utf8", env: { PATH: process.env.PATH, TMPDIR: home } },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /publishing goes on/);
  assert.match(
    result.stdout,
    /tests=failure\nFAIL src\/queries\/jobCollections\.test\.ts/,
  );
});

function publishToStore(flag, mainOutput, optionalOutput) {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    PUSH=1; CHANGED=0; RUN_ID=test-run; VERCEL_DEPLOY_HOOK_URL=hook
    snapshots() { echo "snapshots $*" >&2; case "$1" in publish) echo "$MAIN";; publish-optional) echo "$OPTIONAL";; esac; }
    curl() { echo "deploy hook called" >&2; }
    revalidate_live_events() { :; }
    publish_to_store
    echo "changed=$CHANGED"
  `;
  const env = {
    PATH: process.env.PATH,
    TMPDIR: home,
    MAIN: mainOutput,
    OPTIONAL: optionalOutput,
  };
  if (flag) {
    env.PUBLIC_RECORDS_REFRESH = "1";
  }
  return spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    { encoding: "utf8", env },
  );
}

test("without PUBLIC_RECORDS_REFRESH the store publish is unchanged", () => {
  const result = publishToStore(
    false,
    "Unchanged; the live version stays v1",
    "",
  );
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /publish-optional|deploy hook/);
  assert.match(result.stdout, /changed=0/);
});

test("PUBLIC_RECORDS_REFRESH publishes the public records and deploys when only they changed", () => {
  const result = publishToStore(
    true,
    "Unchanged; the live version stays v1",
    "Published optional publicRecords version v2",
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stderr,
    /snapshots publish-optional --name=publicRecords --run-id=test-run\n[\s\S]*snapshots publish --run-id=test-run\n[\s\S]*deploy hook called/,
  );
  // The main snapshots did not change, so nothing waits on a new jobs snapshot.
  assert.match(result.stdout, /changed=0/);
});

test("PUBLIC_RECORDS_REFRESH unchanged records add no deploy", () => {
  const result = publishToStore(
    true,
    "Unchanged; the live version stays v1",
    "Unchanged; optional publicRecords stays v2",
  );
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /deploy hook/);
});

test("a published snapshot rolls out App Hosting main and calls the Vercel hook while both are set", () => {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    PUSH=1; CHANGED=0; RUN_ID=test-run
    APPHOSTING_BACKEND=web; VERCEL_DEPLOY_HOOK_URL=hook
    snapshots() { echo "Published version v3"; }
    npx() { echo "npx $*" >&2; }
    curl() { echo "deploy hook called" >&2; }
    revalidate_live_events() { :; }
    publish_to_store
  `;
  const result = spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    { encoding: "utf8", env: { PATH: process.env.PATH, TMPDIR: home } },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stderr,
    /apphosting:rollouts:create web --git-branch main --force[\s\S]*deploy hook called/,
  );
});

test("the shared entry refuses to run without naming its runner", () => {
  const result = spawnSync("bash", [join(scripts, "refresh-data.sh")], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, TMPDIR: home },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /--runner=mac or --runner=sandbox is required/);
});
