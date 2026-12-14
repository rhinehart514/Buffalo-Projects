import assert from "node:assert/strict";
import { test } from "node:test";
import { branchName, parseArgs } from "./ship.mjs";

test("paths come after --, flags before", () => {
  assert.deepEqual(
    parseArgs(["-m", "fix(jobs): a", "--no-merge", "--", "a.ts", "b.ts"]),
    { message: "fix(jobs): a", title: undefined, merge: false, dryRun: false, paths: ["a.ts", "b.ts"] },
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
  for (const message of ["feat(jobs): a", "fix: b", "refactor(record)!: c\n\nbody", "revert: d"]) {
    assert.equal(parseArgs(["-m", message]).message, message);
  }
  for (const message of ["update stuff", "Feat: a", "feat(jobs):a", "wip(jobs): a", "feat(): a"]) {
    assert.throws(() => parseArgs(["-m", message]), /ship: -m must be `type\(scope\): what`/);
  }
});
