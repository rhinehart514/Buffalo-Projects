#!/usr/bin/env node
/**
 * One line for the refresh summary naming the job sources the run could not
 * read, so a wall across a whole platform can't hide inside "jobs success".
 * From 11/19 every Workday tenant (M&T, Moog, Roswell Park, KeyBank and 24
 * more) answered with a Cloudflare bot challenge while each run said success.
 *
 * Usage: node scripts/unread-sources.mjs <jobs-snapshot.json>
 * Prints nothing when every source was read. Exit 0 always.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CHALLENGE = /bot challenge/i;

/** `{ unread, challenged, note }` for a published jobs snapshot. */
export function unreadSources(snapshot) {
  const failed = (snapshot?.sourceRuns ?? []).filter(
    (run) => run.status === "failed",
  );
  const challenged = failed.filter((run) => CHALLENGE.test(run.reason ?? ""));
  if (failed.length === 0) {
    return { unread: 0, challenged: 0, note: "" };
  }
  const walled =
    challenged.length > 0
      ? ` (${challenged.length} behind a bot challenge)`
      : "";
  return {
    unread: failed.length,
    challenged: challenged.length,
    note: `unread job sources ${failed.length}${walled}`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const snapshot = JSON.parse(readFileSync(process.argv[2] ?? "", "utf8"));
    const { challenged, note } = unreadSources(snapshot);
    process.stdout.write(`${challenged}\t${note}\n`);
  } catch {
    process.stdout.write("0\t\n");
  }
}
