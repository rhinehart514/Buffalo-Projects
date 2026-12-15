// Unit tests never read the published snapshots in apps/web/src/data. Those
// files change with every daily refresh, and tests that counted them failed
// the refresh on 11/11, 12/04, 12/08, 12/09 and 12/11 (AGENTS.md safeguard 4).
// In unit tests, @/data/bundledSnapshots and the snapshot JSON imports serve
// the fixed fixtures in apps/web/src/test/snapshots (aliases in
// apps/web/vitest.config.ts); this check fails a test that reaches around them.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import snapshotFiles from "../apps/web/src/data/snapshotFiles.json" with { type: "json" };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Tests that read the published files on purpose. Each checks something that
 * must hold whatever the day's data is, and counts nothing. Keep it short.
 */
export const ALLOWED = new Map([
  ["apps/web/src/composition/publicReadsSnapshots.test.ts", "every committed snapshot passes its publish schema"],
  ["apps/web/src/jobs/__tests__/publishedArtifacts.test.ts", "no opted-out employer or unverified pay in any published file"],
  ["apps/web/src/publicRecords/committedSnapshot.test.ts", "every public record carries its provenance"],
]);

const SNAPSHOT_NAMES = Object.values(snapshotFiles).map((file) => file.replace(/\.json$/u, ""));
const names = SNAPSHOT_NAMES.join("|");

const RULES = [
  {
    // import x from "@/data/jobs-snapshot.json", "../data/first-seen.json", import("…")
    pattern: new RegExp(`["'\`](?:[^"'\`]*/)?data/(?:${names})\\.json["'\`]`, "u"),
    what: "imports a published snapshot",
  },
  {
    // readFileSync("src/data/…"), join(__dirname, "../data"), join(root, "src", "data", …)
    pattern: /["'`](?:[^"'`]*\/)?src\/data(?:\/[^"'`]*)?["'`]|["'`]\.\.\/data["'`]|["'`]src["'`]\s*,\s*["'`]data["'`]/u,
    what: "reads the published snapshot folder",
  },
];

const FIX =
  "Unit tests read the fixed fixtures in apps/web/src/test/snapshots: @/data/bundledSnapshots (readBundledSnapshot) and the snapshot imports already serve them, so import the module that reads the data and add a record to the fixture if the test needs one. " +
  "The files in src/data change every day, and a test that counts them fails the daily refresh (AGENTS.md safeguard 4). " +
  "A test that only checks the published files' shape, never their counts or particular records, can be added to ALLOWED in scripts/check-live-data-tests.mjs with its reason.";

/** Each line of a test file or test helper that reads the published snapshots. */
export function liveDataReads(path, text) {
  if (ALLOWED.has(path)) return [];
  return text.split("\n").flatMap((line, index) =>
    RULES.filter((rule) => rule.pattern.test(line)).map(
      (rule) => `${path}:${index + 1}: ${rule.what} (${line.trim()})`,
    ),
  );
}

export function testFiles(root = ROOT) {
  return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "apps/web"], { cwd: root, encoding: "utf8" })
    .split("\0")
    // Tests and the helpers under src/test they share.
    .filter((path) => /\.test\.(?:[cm]?[jt]sx?)$/u.test(path) || /^apps\/web\/src\/test\/.*\.(?:[cm]?[jt]sx?)$/u.test(path));
}

function main() {
  const allowedMissing = [...ALLOWED.keys()].filter((path) => !testFiles().includes(path));
  const errors = [
    ...testFiles().flatMap((path) => liveDataReads(path, readFileSync(join(ROOT, path), "utf8"))),
    ...allowedMissing.map((path) => `scripts/check-live-data-tests.mjs: ALLOWED names ${path}, which no longer exists; remove it`),
  ];
  if (errors.length > 0) {
    process.stderr.write(`${errors.join("\n")}\n\n${FIX}\n`);
    process.exit(1);
  }
}

const invoked = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : null;
if (invoked === import.meta.url) main();
