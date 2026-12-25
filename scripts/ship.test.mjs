import assert from "node:assert/strict";
import { test } from "node:test";
import { branchName, messageBody, nodeProblem, overlapping, parseArgs, telling, titleProblem } from "./ship.mjs";

test("paths come after --, flags before", () => {
  assert.deepEqual(
    parseArgs(["-m", "fix(jobs): a", "-m", "why", "--no-merge", "--", "a.ts", "b.ts"]),
    { message: "fix(jobs): a\n\nwhy", title: undefined, merge: false, anyway: false, dryRun: false, paths: ["a.ts", "b.ts"] },
  );
  assert.deepEqual(parseArgs([]).paths, []);
  assert.equal(parseArgs([]).merge, true);
});

test("the branch is named from the commit subject without its type", () => {
  const at = new Date("2026-12-07T22:41:00Z");
  assert.equal(
    branchName("feat(funding): Federal calls join /funding\n\nbody", at),
    "ship/federal-calls-join-funding-12072241",
  );
  assert.equal(branchName("!!!", at), "ship/change-12072241");
});

test("-m must be a conventional commit subject", () => {
  for (const message of ["feat(jobs): a", "fix: b", "refactor(record)!: c", "revert: d"]) {
    assert.equal(parseArgs(["-m", message, "-m", "body"]).message, `${message}\n\nbody`);
  }
  for (const message of ["update stuff", "Feat: a", "feat(jobs):a", "wip(jobs): a", "feat(): a"]) {
    assert.throws(() => parseArgs(["-m", message]), /ship: -m must be `type\(scope\): what`/);
  }
});

test("a title is one short line, and the rest is said below it", () => {
  assert.equal(titleProblem("fix(events): leave out a missing venue"), undefined);
  assert.match(titleProblem(`fix(events): ${"a".repeat(80)}`), /is 93 characters; keep it to 72/);
  assert.throws(() => parseArgs(["-m", "fix(events): a"]), /in a second -m/);
  assert.throws(() => parseArgs(["-m", "fix(events): a\n\nCo-Authored-By: A <a@example.com>"]), /in a second -m/);
  assert.equal(messageBody("fix: a\n\nIt said null.\n\nCo-Authored-By: A <a@example.com>"), "It said null.");
});

test("any release of the pinned Node major can ship", () => {
  assert.equal(nodeProblem("24.19.0", "24.18.0"), undefined);
  assert.match(nodeProblem("22.1.0", "24.18.0"), /needs Node 24/);
});

test("another open pull request on the same files is named, this branch's own isn't", () => {
  const pull = (number, headRefName, ...paths) => ({ number, title: "t", headRefName, files: paths.map((path) => ({ path })) });
  const found = overlapping([pull(1, "ship/a", "a.ts", "b.ts"), pull(2, "ship/mine", "a.ts"), pull(3, "ship/c", "c.ts")], ["a.ts"], "ship/mine");
  assert.deepEqual(found.map((one) => [one.number, one.shared]), [[1, ["a.ts"]]]);
});

test("shared docs don't stop a ship unless docs are all that changed", () => {
  assert.deepEqual(telling(["docs/architecture.md", "a.ts", "pnpm-lock.yaml"]), ["a.ts"]);
  assert.deepEqual(telling(["docs/hosting.md"]), ["docs/hosting.md"]);
});
