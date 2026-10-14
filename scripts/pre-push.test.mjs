import assert from "node:assert/strict";
import { test } from "node:test";

import { comparisonBase, parsePushedRefs } from "./pre-push.mjs";

const ZERO = "0".repeat(40);
const LOCAL = "a".repeat(40);
const REMOTE = "b".repeat(40);

test("recognizes a push that only deletes refs", () => {
  const refs = parsePushedRefs(
    `(delete) ${ZERO} refs/heads/old ${REMOTE}\n(delete) ${ZERO} refs/heads/older ${REMOTE}\n`,
  );
  assert.equal(refs.length, 2);
  assert.ok(refs.every((ref) => ref.deletes));
});

test("compares an updated branch with what the remote already has", () => {
  const calls = [];
  const base = comparisonBase(
    parsePushedRefs(`refs/heads/x ${LOCAL} refs/heads/x ${REMOTE}`),
    (args) => {
      calls.push(args);
      return "base-sha";
    },
    () => true,
  );
  assert.equal(base, "base-sha");
  assert.deepEqual(calls, [["merge-base", LOCAL, REMOTE]]);
});

test("compares a new branch with origin/main", () => {
  const calls = [];
  const base = comparisonBase(
    parsePushedRefs(
      `(delete) ${ZERO} refs/heads/gone ${REMOTE}\nrefs/heads/new ${LOCAL} refs/heads/new ${ZERO}`,
    ),
    (args) => {
      calls.push(args);
      return args[2] === "origin/main" ? "main-base" : null;
    },
    () => false,
  );
  assert.equal(base, "main-base");
  assert.deepEqual(calls, [["merge-base", LOCAL, "origin/main"]]);
});
