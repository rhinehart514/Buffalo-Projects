import assert from "node:assert/strict";
import { test } from "node:test";
import { findForbidden, prunePaths } from "./export-public.mjs";

test("a neighbor's name, a home path or a personal email stops the export", () => {
  assert.deepEqual(findForbidden("docs/a.md", 'such as "43North"'), ["docs/a.md: names a neighbor"]);
  assert.deepEqual(findForbidden("a.ts", "cd /Users/someone/x"), ["a.ts: home path"]);
  assert.deepEqual(findForbidden("a.ts", "mail someone@gmail.com"), ["a.ts: personal email"]);
  assert.deepEqual(findForbidden("a.ts", 'import("../../web/scripts/x.mjs")'), [
    "a.ts: reaches into the private web app",
  ]);
});

test("ordinary tool text and the scanner's fake monorepos pass", () => {
  assert.deepEqual(findForbidden("a.ts", 'such as "M&T Bank"; /Users/example/app'), []);
  assert.deepEqual(
    findForbidden("packages/scanner/src/scan.test.ts", '"apps/web/src/index.ts": ""'),
    [],
  );
});

test("path aliases for packages that stayed private are dropped", () => {
  const paths = {
    "@buffalo/schema": ["packages/schema/src/index.ts"],
    "@buffalo/core/*": ["packages/core/src/*"],
    "@buffalo/surface-runtime": ["packages/surface-runtime/src/index.ts"],
  };
  const exported = new Set(["packages/schema/src/index.ts", "packages/core/src"]);
  assert.deepEqual(Object.keys(prunePaths(paths, (path) => exported.has(path))), [
    "@buffalo/schema",
    "@buffalo/core/*",
  ]);
});
