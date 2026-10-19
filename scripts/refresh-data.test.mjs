import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
  assert.equal(existsSync(`${workdir}.lock`), false, "the local lock was released");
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

test("the shared entry refuses to run without naming its runner", () => {
  const result = spawnSync("bash", [join(scripts, "refresh-data.sh")], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, TMPDIR: home },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /--runner=mac or --runner=sandbox is required/);
});
