import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";

import {
  parseGrowthAllowances,
  runBaselineGrowthCheck,
  totalsGrowth,
  uncoveredGrowth,
} from "./baseline-growth.mjs";

const fixtures = [];
afterEach(() => {
  for (const root of fixtures.splice(0))
    rmSync(root, { recursive: true, force: true });
});

const totals = (baseline) => new Map(Object.entries(baseline.totals));

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "buffalo-growth-"));
  fixtures.push(root);
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  git("init", "--initial-branch=main");
  git("config", "user.email", "quality-test@example.invalid");
  git("config", "user.name", "Quality test");
  git("config", "commit.gpgsign", "false");
  git("config", "core.hooksPath", "/dev/null");
  const write = (value) =>
    writeFileSync(
      join(root, "baseline.json"),
      JSON.stringify({ totals: value }),
    );
  const commit = (message) => {
    git("add", "baseline.json");
    git("commit", "--allow-empty", "-m", message);
  };
  write({ "hardcoded-color": 2 });
  commit("base");
  git("switch", "-c", "feature");
  const check = (options = {}) =>
    runBaselineGrowthCheck({
      root,
      baselinePath: "baseline.json",
      totals,
      trailerName: "UI-drift-growth",
      label: "Test growth",
      ...options,
    });
  return { root, git, write, commit, check };
}

test("totals allow decreases and moves but report each growing or new rule", () => {
  assert.deepEqual(
    totalsGrowth(
      new Map([
        ["unchanged", 4],
        ["reduced", 5],
        ["removed", 9],
      ]),
      new Map([
        ["unchanged", 4],
        ["reduced", 1],
        ["new-rule", 2],
      ]),
    ),
    [{ key: "new-rule", from: 0, to: 2, delta: 2 }],
  );
});

test("trailers are namespaced, cumulative, single-line and require a reason", () => {
  const allowances = parseGrowthAllowances(
    [
      "UI-drift-growth: hardcoded-color +2 -- reviewed legacy palette\n",
      "ui-drift-growth: hardcoded-color +1 -- one more\n",
      "Anti-slop-growth: hardcoded-color +99 -- different policy\n",
      "UI-drift-growth: blank +1 --   \n",
      "UI-drift-growth: missing +1\n",
      "UI-drift-growth: multiline +1 --\nnot a reason on the trailer\n",
      "UI-drift-growth:\nline-break +1 -- invalid\n",
    ],
    "UI-drift-growth",
  );
  assert.deepEqual([...allowances], [["hardcoded-color", 3]]);
  assert.deepEqual(
    uncoveredGrowth(
      [
        { key: "hardcoded-color", delta: 3 },
        { key: "other-rule", delta: 1 },
      ],
      allowances,
    ),
    [{ key: "other-rule", delta: 1 }],
  );
});

test("git check rejects working baseline growth, accepts sufficient branch trailers", () => {
  const { write, commit, check } = fixture();
  assert.equal(check(), 0);
  write({ "hardcoded-color": 1 });
  assert.equal(check(), 0);
  write({ "hardcoded-color": 4 });
  assert.equal(check(), 1);
  commit(
    "accept one\n\nUI-drift-growth: hardcoded-color +1 -- reviewed exception",
  );
  assert.equal(check(), 1);
  commit(
    "accept second\n\nUI-drift-growth: hardcoded-color +1 -- another reviewed exception",
  );
  assert.equal(check(), 0);
  write({ "hardcoded-color": 5 });
  assert.equal(check(), 1);
});

test("uses merge-base rather than a later main tip, and ignores main's trailers", () => {
  const { git, write, commit, check } = fixture();
  git("switch", "main");
  write({ "hardcoded-color": 20 });
  commit("main changed\n\nUI-drift-growth: hardcoded-color +20 -- main only");
  git("switch", "feature");
  write({ "hardcoded-color": 3 });
  assert.equal(check(), 1);
});

test("explicit base is honored; invalid override fails instead of skipping", () => {
  const { git, write, commit, check } = fixture();
  write({ "hardcoded-color": 3 });
  commit("new comparison snapshot");
  const baseOverride = git("rev-parse", "HEAD").trim();
  assert.equal(check({ baseOverride }), 0);
  assert.equal(check({ baseOverride: "missing-ref" }), 1);
});

test("missing main or historical baseline emits a successful SKIP", () => {
  const { git, check } = fixture();
  assert.equal(check({ baselinePath: "not-in-base.json" }), 0);
  git("branch", "-D", "main");
  assert.equal(check(), 0);
});
