import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { z } from "zod";

import SNAPSHOT_FILES from "./snapshotFiles.json";

export type BundledSnapshot = keyof typeof SNAPSHOT_FILES;

// The jobs snapshots are read from disk, not imported. An import makes webpack
// parse the JSON in every compilation and copy it into server chunks that each
// prerender worker loads; at 14 MB of jobs (11/8) that took the build past
// Vercel's 8 GB machine. next.config.mjs traces these files into the output.
// Not server-only: repository scripts read the same files; node:fs keeps it
// out of client bundles.
const ROOTS = [
  join(process.cwd(), "src/data"),
  // Repository-root scripts and tools that import web modules.
  join(process.cwd(), "apps/web/src/data"),
];

/**
 * The file from apps/web, whether or not it exists: for scripts that write it
 * or read an older commit's copy.
 */
export function bundledSnapshotFile(name: BundledSnapshot): string {
  return `src/data/${SNAPSHOT_FILES[name]}`;
}

export function bundledSnapshotPath(name: BundledSnapshot): string {
  const file = SNAPSHOT_FILES[name];
  const found = ROOTS.map((root) => join(root, file)).find((path) =>
    existsSync(path),
  );
  if (!found) {
    throw new Error(
      `Bundled snapshot ${file} not found under ${ROOTS.join(" or ")}.`,
    );
  }
  return found;
}

/** The hydrated snapshot, validated by its schema; a bad artifact throws. */
export function readBundledSnapshot<Schema extends z.ZodType>(
  name: BundledSnapshot,
  schema: Schema,
): z.output<Schema> {
  return schema.parse(
    JSON.parse(readFileSync(bundledSnapshotPath(name), "utf8")),
  );
}
