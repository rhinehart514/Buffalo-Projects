import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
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

test("the Mac wrapper skips while another local refresh holds the lock", () => {
  const envFile = join(home, "mac.env");
  writeFileSync(envFile, "TYPESAFE_API_KEY=test\n");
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

test("the Mac wrapper stops loudly when its Node can't start", () => {
  // 12/17: a Homebrew upgrade broke node@24 and every step after checkout died.
  const bin = join(home, ".local/share/mise/installs/node/24/bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "node"), "#!/bin/sh\nexit 134\n", { mode: 0o755 });
  const envFile = join(home, "broken-node.env");
  writeFileSync(envFile, "TYPESAFE_API_KEY=test\n");
  try {
    const { status, stdout } = runLocal(envFile);
    assert.equal(status, 1);
    assert.match(stdout, /Node can't start/);
  } finally {
    rmSync(join(home, ".local"), { recursive: true, force: true });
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
  writeFileSync(envFile, "TYPESAFE_API_KEY=test\n");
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

test("failing unit tests keep their output for the alert email", () => {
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
  assert.match(result.stdout, /nothing is published/);
  assert.match(
    result.stdout,
    /tests=failure\nFAIL src\/queries\/jobCollections\.test\.ts/,
  );
});

test("failing unit tests stop the run before anything is published", () => {
  const source = readFileSync(join(scripts, "refresh-data.sh"), "utf8");
  const tests = source.indexOf('if ! run_tests ${test_env[@]+"${test_env[@]}"} pnpm');
  assert.ok(tests > 0, "the refresh runs the unit tests");
  assert.match(source.slice(tests), /^if ! run_tests [^\n]*\n\s+TESTS=failure\n\s+SUMMARY="[^"]+"\n\s+exit 1\n/);
  // validate_snapshots holds them; the run calls it before anything publishes.
  const validate = source.indexOf("\n  validate_snapshots\n\n");
  assert.ok(validate > 0 && source.indexOf("validate_snapshots() {") < tests);
  assert.ok(validate < source.indexOf("  publish_reports\n"));
  assert.ok(validate < source.indexOf("    publish_to_store\n"));
  assert.ok(validate < source.indexOf("    commit_snapshots\n"));
});

// Production as the wait sees it: SEEN_JOBS, SEEN_EVENTS and SEEN_SHA are what
// /api/jobs, /events and /api/health answer.
function waitForProduction(env) {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    cd "$TMPDIR/wait"
    SITE="https://example.test"; PUBLIC=skipped
    curl() {
      case "$*" in
        *"/api/jobs"*) echo '{"coverage":{"snapshotGeneratedAt":"'"$SEEN_JOBS"'"}}' ;;
        *"/events"*) echo '<script>{"@type":"Dataset","dateModified":"'"$SEEN_EVENTS"'"}</script>' ;;
        *"/api/health"*) echo '{"status":"ok","sha":"'"$SEEN_SHA"'"}' ;;
      esac
    }
    wait_for_production
    echo "public=$PUBLIC"
  `;
  const dir = join(home, "wait", "apps", "web", "src", "data");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "jobs-snapshot.json"), JSON.stringify({ generatedAt: "jobs-new" }));
  writeFileSync(join(dir, "buffalo-events.json"), JSON.stringify({ generatedAt: "events-new" }));
  return spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        TMPDIR: home,
        PUBLIC_WAIT_ATTEMPTS: "2",
        PUBLIC_WAIT_SECONDS: "0",
        JOBS: "success",
        EVENTS: "success",
        DEPLOYED_SHA: "",
        SEEN_JOBS: "jobs-new",
        SEEN_EVENTS: "events-new",
        SEEN_SHA: "old-sha",
        ...env,
      },
    },
  );
}

test("the wait passes once production serves the new jobs and events", () => {
  const result = waitForProduction({});
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /public=success\n/);
});

test("the wait checks what was published, not only the jobs snapshot", () => {
  // Jobs failed, so the jobs file is the live one; events published but
  // production still serves the old events.
  const result = waitForProduction({
    JOBS: "failure",
    SEEN_JOBS: "jobs-old",
    SEEN_EVENTS: "events-old",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Events: expected events-new; production serves events-old/);
  assert.doesNotMatch(result.stdout, /Jobs: expected/);
  assert.match(result.stdout, /public=failure\n/);

  // Events failed and jobs are live: jobs alone decide.
  const jobsOnly = waitForProduction({ EVENTS: "failure", SEEN_EVENTS: "events-old" });
  assert.match(jobsOnly.stdout, /public=success\n/);
});

test("after a deploy the wait also needs production on the deployed commit", () => {
  const stale = waitForProduction({ DEPLOYED_SHA: "new-sha" });
  assert.equal(stale.status, 0, stale.stderr);
  assert.match(stale.stdout, /Commit: expected new-sha; production serves old-sha/);
  assert.match(stale.stdout, /public=failure\n/);

  const live = waitForProduction({ DEPLOYED_SHA: "new-sha", SEEN_SHA: "new-sha" });
  assert.match(live.stdout, /public=success\n/);
});

function sendDigests(exitCode, extraEnv = {}) {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    SITE="https://example.test"; DIGESTS=skipped
    pnpm() { echo "pnpm $*"; return "$DIGEST_EXIT"; }
    send_digests
    echo "digests=$DIGESTS"
  `;
  return spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        TMPDIR: home,
        DIGEST_EXIT: String(exitCode),
        ...extraEnv,
      },
    },
  );
}

test("a failed digest send marks the run failed and the run goes on", () => {
  const result = sendDigests(1, {
    UNSUBSCRIBE_SECRET: "test",
    RESEND_API_KEY: "test",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /pnpm --filter @buffalo\/web alerts:digest\n/);
  assert.match(result.stdout, /the run goes on and reports failure/);
  assert.match(result.stdout, /digests=failure\n/);
});

test("without mail credentials digests render as a dry run", () => {
  const result = sendDigests(0);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /alerts:digest --dry-run\n/);
  assert.match(result.stdout, /digests=success\n/);
});

test("digests go out only once production serves the snapshot, and a failure fails the run", () => {
  const source = readFileSync(join(scripts, "refresh-data.sh"), "utf8");
  assert.match(
    source,
    /if \[\[ "\$PUBLIC" == success \]\]; then\n\s+send_digests\n/,
  );
  assert.doesNotMatch(source, /alerts:digest[^\n]*\|\| true/);
  assert.match(source, /"\$DIGESTS" == failure \]\]; then\n\s+exit 1/);
});

function pullSnapshots(failures, message) {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    BASE_DIR="$TMPDIR/base"; SUMMARY=""; CALLS="$TMPDIR/pull-calls"; : > "$CALLS"
    snapshots() {
      echo x >> "$CALLS"
      if (( $(wc -l < "$CALLS") <= FAILURES )); then echo "$MESSAGE" >&2; return 1; fi
      echo "Pulled live version v7"
    }
    status=0
    pull_published_snapshots || status=$?
    echo "status=$status calls=$(wc -l < "$CALLS" | tr -d ' ')"
    echo "summary=$SUMMARY"
  `;
  return spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        TMPDIR: home,
        PULL_ATTEMPTS: "3",
        PULL_RETRY_SECONDS: "0",
        FAILURES: String(failures),
        MESSAGE: message,
      },
    },
  );
}

test("a pull that fails once is retried and the run goes on", () => {
  const result = pullSnapshots(1, "Error: getaddrinfo ENOTFOUND storage.googleapis.com");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /attempt 1 of 3 failed \(network error reaching Cloud Storage\)/);
  assert.match(result.stdout, /status=0 calls=2\n/);
});

test("a pull that keeps failing stops with a summary naming the cause", () => {
  const result = pullSnapshots(
    9,
    "The billing account for the owning project is disabled in state delinquent",
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /status=1 calls=3\n/);
  assert.match(
    result.stdout,
    /summary=could not pull the published snapshots after 3 attempts: Google Cloud billing for the project is disabled/,
  );
});

function publishToStore(flag, mainOutput, optionalOutput) {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    PUSH=1; CHANGED=0; RUN_ID=test-run; APPHOSTING_BACKEND=web; REPO_ROOT="$PWD"
    snapshots() { echo "snapshots $*" >&2; case "$1" in publish) echo "$MAIN";; publish-optional) echo "$OPTIONAL";; esac; }
    npx() { echo "rollout created" >&2; }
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
  assert.doesNotMatch(result.stderr, /publish-optional|rollout created/);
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
    /snapshots publish-optional --name=publicRecords --run-id=test-run\n[\s\S]*snapshots publish --run-id=test-run\n[\s\S]*rollout created/,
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
  assert.doesNotMatch(result.stderr, /rollout created/);
});

// The backend has no connected repository, so a git-branch rollout fails;
// the deploy uploads the freshly reset main checkout instead.
test("a published snapshot deploys the main checkout's source to App Hosting", () => {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    PUSH=1; CHANGED=0; RUN_ID=test-run; APPHOSTING_BACKEND=web; REPO_ROOT="$PWD"
    snapshots() { echo "Published version v3"; }
    npx() { echo "npx $*" >&2; }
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
    /firebase-tools@[\d.]+ deploy --only apphosting:web --project buffalo-projects-4ca32 --non-interactive --force/,
  );
  assert.doesNotMatch(result.stderr, /--git-branch/);
});

test("a deploy refused while another rollout runs is tried again", () => {
  const script = `
    set -euo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    APPHOSTING_BACKEND=web; REPO_ROOT="$PWD"; DEPLOY_RETRY_WAIT=0
    calls="$TMPDIR/deploy-calls-$$"; : > "$calls"
    npx() { echo x >> "$calls"; [[ "$(wc -l < "$calls")" -ge 3 ]]; }
    deploy_snapshot
    echo "calls $(wc -l < "$calls" | tr -d ' ')"
  `;
  const result = spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    { encoding: "utf8", env: { PATH: process.env.PATH, TMPDIR: home } },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Deploy attempt 2 failed; trying again in 0s\./);
  assert.match(result.stdout, /calls 3/);
});

test("a deploy that keeps failing stops the refresh after four tries", () => {
  const script = `
    set -uo pipefail
    REFRESH_DATA_LIBRARY_ONLY=1 source "$1"
    APPHOSTING_BACKEND=web; REPO_ROOT="$PWD"; DEPLOY_RETRY_WAIT=0
    calls="$TMPDIR/deploy-calls-$$"; : > "$calls"
    npx() { echo x >> "$calls"; return 1; }
    status=0; deploy_snapshot || status=$?
    echo "calls $(wc -l < "$calls" | tr -d ' ')"
    exit $status
  `;
  const result = spawnSync(
    "bash",
    ["-c", script, "test", join(scripts, "refresh-data.sh")],
    { encoding: "utf8", env: { PATH: process.env.PATH, TMPDIR: home } },
  );
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /calls 4/);
});

test("the entry refuses to run without naming its runner", () => {
  const result = spawnSync("bash", [join(scripts, "refresh-data.sh")], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, TMPDIR: home },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /--runner=mac or --runner=cloud is required/);
});
