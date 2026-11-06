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

test("the shared entry refuses to run without naming its runner", () => {
  const result = spawnSync("bash", [join(scripts, "refresh-data.sh")], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, TMPDIR: home },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /--runner=mac or --runner=sandbox is required/);
});
