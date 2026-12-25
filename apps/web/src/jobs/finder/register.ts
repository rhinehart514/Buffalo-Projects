/**
 * Writes gated sources into the three files a new source changes: the
 * definitions (appended, as every batch has been), the public coverage log and
 * the fingerprint its test holds. Pure: the script reads and writes the files.
 * A source already in the definitions is left alone, so running it again
 * changes nothing.
 */
import { createHash } from "node:crypto";

import type { SourceDefinition } from "./gate";

export interface RegistryFiles {
  /** `sourceDefinitions.json` */
  definitions: string;
  /** `coverageLog.ts` */
  log: string;
  /** `coverageLog.test.ts` */
  logTest: string;
}

/** The sources the refresh reads: what the coverage log's fingerprint covers. */
export function automatedSourceIds(
  definitions: readonly SourceDefinition[],
): string[] {
  return definitions
    .filter(
      (entry) =>
        !entry.paused && entry.collector && entry.policy["automatic"] === true,
    )
    .map((entry) => entry.source.sourceId)
    .sort();
}

export function sourceFingerprint(sourceIds: readonly string[]): string {
  return createHash("sha256")
    .update(sourceIds.join("\n"))
    .digest("hex")
    .slice(0, 12);
}

function listed(names: readonly string[]): string {
  return names.length === 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function coverageEntry(names: readonly string[]): string {
  return `Added ${names.length} ${names.length === 1 ? "employer" : "employers"}, each read and checked against its own pages first: ${listed(names)}.`;
}

const LOG_HEAD = "export const COVERAGE_LOG: readonly CoverageChange[] = [\n";
const LOGGED = /const LOGGED = \{[^}]*\};/u;

export function registerSources(
  files: RegistryFiles,
  additions: readonly SourceDefinition[],
  today: string,
): { files: RegistryFiles; added: SourceDefinition[] } {
  // SAFETY: the file is parsed against each adapter's schema when it loads.
  const current = JSON.parse(files.definitions) as SourceDefinition[];
  const seen = new Set(current.map((entry) => entry.source.sourceId));
  const added: SourceDefinition[] = [];
  for (const entry of additions) {
    if (!seen.has(entry.source.sourceId)) {
      seen.add(entry.source.sourceId);
      added.push({
        source: { ...entry.source, verifiedAt: today },
        collector: entry.collector,
        policy: entry.policy,
      });
    }
  }
  if (added.length === 0) {
    return { files, added };
  }
  if (!files.log.includes(LOG_HEAD) || !LOGGED.test(files.logTest)) {
    throw new Error(
      "coverageLog.ts or coverageLog.test.ts changed shape; update finder/register.ts.",
    );
  }
  const close = files.definitions.lastIndexOf("]");
  const head = files.definitions.slice(0, close).trimEnd();
  const appended = added
    .map((entry) => JSON.stringify(entry, null, 2))
    .join(",\n");
  const separator = current.length > 0 ? "," : "";
  const log = files.log.replace(
    LOG_HEAD,
    `${LOG_HEAD}  {\n    date: ${JSON.stringify(today)},\n    change: ${JSON.stringify(coverageEntry(added.map((entry) => entry.source.organization)))},\n  },\n`,
  );
  const sourceIds = automatedSourceIds([...current, ...added]);
  const entries = (log.match(/^\s+date: "/gmu) ?? []).length;
  return {
    added,
    files: {
      definitions: `${head}${separator}\n${appended}\n]\n`,
      log,
      logTest: files.logTest.replace(
        LOGGED,
        `const LOGGED = {\n  sources: ${sourceIds.length},\n  fingerprint: "${sourceFingerprint(sourceIds)}",\n  entries: ${entries},\n};`,
      ),
    },
  };
}
