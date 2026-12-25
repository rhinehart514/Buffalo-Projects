import assert from "node:assert/strict";
import test from "node:test";

import {
  assessChangedCoverage,
  coverageRunArgs,
  isCoverageCandidate,
} from "./check-changed-coverage.mjs";

test("limits the changed-file gate to executable server and domain TypeScript", () => {
  for (const path of [
    "apps/web/proxy.ts",
    "apps/web/app/api/builder/route.ts",
    "apps/web/src/projectRecord/store.ts",
    "apps/web/src/lib/value.ts",
  ]) {
    assert.equal(isCoverageCandidate(path), true, path);
  }
  assert.equal(isCoverageCandidate("apps/web/src/test/fixtures.ts"), false);
  assert.equal(isCoverageCandidate("apps/web/src/components/Card.tsx"), false);
  assert.equal(isCoverageCandidate("apps/web/src/data/buffalo-jobs.ts"), false);
  assert.equal(isCoverageCandidate("apps/web/src/lib/value.test.ts"), false);
  assert.equal(isCoverageCandidate("apps/web/src/types/domain.ts"), false);
});

test("requires new executable files to clear a stronger per-file floor", () => {
  const failures = assessChangedCoverage(
    [{ status: "A", path: "apps/web/src/services/newService.ts" }],
    new Map([
      [
        "apps/web/src/services/newService.ts",
        {
          lines: { pct: 69 },
          statements: { pct: 69 },
          branches: { pct: 59 },
          functions: { pct: 69 },
        },
      ],
    ]),
  );

  assert.deepEqual(failures, [
    "apps/web/src/services/newService.ts: lines 69% < 70%; statements 69% < 70%; branches 59% < 60%; functions 69% < 70%",
  ]);
});

test("rejects an uninstrumented changed executable file", () => {
  assert.deepEqual(
    assessChangedCoverage(
      [{ status: "M", path: "apps/web/app/api/example/route.ts" }],
      new Map(),
    ),
    [
      "apps/web/app/api/example/route.ts: no coverage record; exercise this public seam or add a documented generated/type-only exception",
    ],
  );
});

test("rejects missing coverage metrics in an existing record", () => {
  const path = "apps/web/src/jobs/example.ts";
  assert.deepEqual(
    assessChangedCoverage([{ status: "A", path }], new Map([[path, {}]])),
    [
      `${path}: lines: expected a finite numeric percentage from 0 to 100; statements: expected a finite numeric percentage from 0 to 100; branches: expected a finite numeric percentage from 0 to 100; functions: expected a finite numeric percentage from 0 to 100`,
    ],
  );
  for (const branches of [undefined, null, {}]) {
    const coverage = {
      lines: { pct: 100 },
      statements: { pct: 100 },
      branches,
      functions: { pct: 100 },
    };
    assert.deepEqual(
      assessChangedCoverage(
        [{ status: "A", path }],
        new Map([[path, coverage]]),
      ),
      [`${path}: branches: expected a finite numeric percentage from 0 to 100`],
    );
  }
});

test("rejects malformed and out-of-range percentages for every metric", () => {
  const path = "apps/web/src/jobs/example.ts";
  const metrics = ["lines", "statements", "branches", "functions"];
  const invalidPercentages = [
    undefined,
    null,
    "Unknown",
    "100",
    true,
    NaN,
    Infinity,
    -Infinity,
    -1,
    100.1,
  ];
  for (const metric of metrics) {
    for (const percentage of invalidPercentages) {
      const coverage = Object.fromEntries(
        metrics.map((name) => [name, { pct: 100 }]),
      );
      coverage[metric] = { pct: percentage };
      assert.deepEqual(
        assessChangedCoverage(
          [{ status: "A", path }],
          new Map([[path, coverage]]),
        ),
        [
          `${path}: ${metric}: expected a finite numeric percentage from 0 to 100`,
        ],
        `${metric} with percentage ${String(percentage)}`,
      );
    }
  }
});

test("accepts percentage bounds and still enforces the coverage floor", () => {
  const path = "apps/web/src/jobs/example.ts";
  const coverage = {
    lines: { pct: 100 },
    statements: { pct: 100 },
    branches: { pct: 100 },
    functions: { pct: 100 },
  };
  assert.deepEqual(
    assessChangedCoverage([{ status: "A", path }], new Map([[path, coverage]])),
    [],
  );
  coverage.branches.pct = 0;
  assert.deepEqual(
    assessChangedCoverage([{ status: "A", path }], new Map([[path, coverage]])),
    [`${path}: branches 0% < 60%`],
  );
});

test("uses a pragmatic floor for modified legacy files", () => {
  assert.deepEqual(
    assessChangedCoverage(
      [{ status: "M", path: "apps/web/src/lib/legacy.ts" }],
      new Map([
        [
          "apps/web/src/lib/legacy.ts",
          {
            lines: { pct: 60 },
            statements: { pct: 60 },
            branches: { pct: 35 },
            functions: { pct: 70 },
          },
        ],
      ]),
    ),
    [],
  );
});

test("measures only the changed files, with the suite-wide floors off", () => {
  const args = coverageRunArgs(["apps/web/app/api/teams/[id]/route.ts"]);
  assert.deepEqual(args.slice(0, 2), ["related", "app/api/teams/[id]/route.ts"]);
  assert.ok(args.includes("--run"));
  assert.ok(args.includes("--coverage.include=app/api/teams/\\[id\\]/route.ts"));
  assert.ok(args.includes("--coverage.thresholds.branches=0"));
});
