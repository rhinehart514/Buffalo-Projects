import assert from "node:assert/strict";
import { test } from "node:test";

import {
  baselineGrowth,
  parseGrowthAllowances,
  uncoveredGrowth,
} from "./check-anti-slop-growth.mjs";

const baseline = (totals, suppressionCounts = []) => ({
  totals,
  suppressions: suppressionCounts.map((count) => ({ count })),
});

test("moving findings between files keeps totals and passes", () => {
  const base = baseline({ "anti-slop(no-module-mocking)": 4 }, [1, 1]);
  const moved = baseline({ "anti-slop(no-module-mocking)": 4 }, [2]);
  assert.deepEqual(baselineGrowth(base, moved), []);
});

test("reports rule and suppression increases, ignores decreases", () => {
  const base = baseline(
    { "anti-slop(no-module-mocking)": 4, "anti-slop(no-runtime-typeof)": 9 },
    [1],
  );
  const current = baseline(
    {
      "anti-slop(no-module-mocking)": 7,
      "anti-slop(no-runtime-typeof)": 2,
      "anti-slop(new-rule)": 1,
    },
    [1, 2],
  );
  assert.deepEqual(baselineGrowth(base, current), [
    { key: "new-rule", from: 0, to: 1, delta: 1 },
    { key: "no-module-mocking", from: 4, to: 7, delta: 3 },
    { key: "suppressions", from: 1, to: 3, delta: 2 },
  ]);
});

test("trailers must name the rule, cover the delta and give a reason", () => {
  const allowances = parseGrowthAllowances([
    "refactor: split\n\nAnti-slop-growth: no-module-mocking +2 -- split module\n",
    "fix\n\nAnti-slop-growth: anti-slop(no-module-mocking) +1 -- one more",
    "Anti-slop-growth: suppressions +5",
    "Anti-slop-growth: no-runtime-typeof +1 --   ",
  ]);
  assert.equal(allowances.get("no-module-mocking"), 3);
  assert.equal(allowances.has("suppressions"), false);
  assert.equal(allowances.has("no-runtime-typeof"), false);

  const growth = [
    { key: "no-module-mocking", from: 4, to: 7, delta: 3 },
    { key: "suppressions", from: 1, to: 3, delta: 2 },
  ];
  assert.deepEqual(
    uncoveredGrowth(growth, allowances).map((entry) => entry.key),
    ["suppressions"],
  );
});
