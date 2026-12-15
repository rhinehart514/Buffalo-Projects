import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { z } from "zod";

import type { BundledSnapshot } from "@/data/bundledSnapshots";
import SNAPSHOT_FILES from "@/data/snapshotFiles.json";

/**
 * What `@/data/bundledSnapshots` is in unit tests (an alias in
 * vitest.config.ts): a small, fixed sample of the published snapshots, cut
 * from the 10/23 snapshot. The files in src/data change with every daily
 * refresh, and tests that counted them failed the refresh five times. Edit
 * the fixtures by hand when a test needs a new case, then rebuild the
 * redirect table with `vitest run src/jobs/retiredJobRedirectTable.test.ts -u`.
 */
export const FIXTURE_SNAPSHOT_DIR = join(process.cwd(), "src/test/snapshots");

export function bundledSnapshotPath(name: BundledSnapshot): string {
  return join(FIXTURE_SNAPSHOT_DIR, SNAPSHOT_FILES[name]);
}

export function readBundledSnapshot<Schema extends z.ZodType>(
  name: BundledSnapshot,
  schema: Schema,
): z.output<Schema> {
  return schema.parse(
    JSON.parse(readFileSync(bundledSnapshotPath(name), "utf8")),
  );
}
