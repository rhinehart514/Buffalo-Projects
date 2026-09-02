import assert from "node:assert/strict";
import test from "node:test";

import {
  assessChangedCoverage,
  isCoverageCandidate,
} from "./check-changed-coverage.mjs";

test("limits the changed-file gate to executable server and domain TypeScript", () => {
  assert.equal(isCoverageCandidate("apps/web/src/services/projectService.ts"), true);
  assert.equal(isCoverageCandidate("apps/web/app/api/builder/route.ts"), true);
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
