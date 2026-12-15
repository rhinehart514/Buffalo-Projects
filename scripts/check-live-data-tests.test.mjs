import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { ALLOWED, liveDataReads, testFiles } from "./check-live-data-tests.mjs";

const at = "apps/web/src/jobs/example.test.ts";

test("importing a published snapshot fails, however the path is written", () => {
  for (const line of [
    'import historyJson from "@/data/job-history.json";',
    "import snapshot from '../data/jobs-snapshot.json';",
    'const events = await import("@/data/buffalo-events.json");',
    'import table from "../../src/data/job-redirects.json";',
  ]) {
    assert.match(liveDataReads(at, line)[0], /^apps\/web\/src\/jobs\/example\.test\.ts:1: imports a published snapshot/u, line);
  }
});

test("reading the published folder from disk fails", () => {
  for (const line of [
    'readFileSync(resolve(__dirname, "../data/job-history.json"), "utf8")',
    'const dir = join(__dirname, "../data");',
    'readFileSync(join(appRoot, "src", "data", "first-seen.json"), "utf8")',
    'const path = join(process.cwd(), "src/data/public-records.json");',
  ]) {
    assert.ok(liveDataReads(at, line).length > 0, line);
  }
});

test("the fixture readers, the event module and unrelated names pass", () => {
  const text = [
    'import { readBundledSnapshot } from "@/data/bundledSnapshots";',
    'import { EVENT_SOURCE_RECORDS } from "@/data/buffalo-events";',
    'import SNAPSHOT_FILES from "@/data/snapshotFiles.json";',
    'import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";',
    'expect(link).toHaveAttribute("href", "/data/jobs/public-records.csv");',
    'writeFileSync(join(dir, "public-records.json"), body);',
    'const fixture = join(process.cwd(), "src/test/snapshots/jobs-snapshot.json");',
  ].join("\n");
  assert.deepEqual(liveDataReads(at, text), []);
});

test("the error names the line, and allowed files skip the check", () => {
  const text = 'import { it } from "vitest";\nimport snapshot from "@/data/jobs-snapshot.json";';
  assert.deepEqual(liveDataReads(at, text), [
    `${at}:2: imports a published snapshot (import snapshot from "@/data/jobs-snapshot.json";)`,
  ]);
  const [allowed] = ALLOWED.keys();
  assert.deepEqual(liveDataReads(allowed, text), []);
});

test("every allowed file exists, and no test in the repo reads the published snapshots", () => {
  const files = testFiles();
  for (const path of ALLOWED.keys()) assert.ok(files.includes(path), path);
  assert.ok(files.some((path) => path.endsWith("src/test/pinJobsSnapshotClock.ts")), "src/test helpers are scanned");
  const root = new URL("..", import.meta.url);
  assert.deepEqual(files.flatMap((path) => liveDataReads(path, readFileSync(new URL(path, root), "utf8"))), []);
});
