#!/usr/bin/env node
// Opt-in hook for the end of the daily refresh: collect the status snapshot,
// save it like `pnpm status` does, and show a macOS notification with the red
// count and the first red item. It never fails the caller: any error exits 0.
//
// Add one line to ~/.buffalo-projects/refresh-data-local.sh, right after
// `step "Done: $summary"` (see docs/operations.md#status):
//
//   BUFFALO_STATUS_REPO="$HOME/Desktop/Buffalo-Projects" node scripts/status/notify.mjs || true
//
// Flags: --dry-run prints the notification instead of showing it.

import { spawnSync } from "node:child_process";

import { collectStatus } from "./collect.mjs";
import { headline } from "./render.mjs";
import { writeStatus } from "./status.mjs";

// AppleScript string literal: escape backslashes and quotes, drop newlines.
export function appleScriptString(text) {
  return `"${String(text).replace(/[\r\n]+/g, " ").replace(/\\/g, "\\\\").replace(/"/g, '\\"').slice(0, 220)}"`;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const now = new Date();
  const status = await collectStatus({ now });
  writeStatus(status, now);
  const { title, message } = headline(status);
  if (dryRun) {
    process.stdout.write(`${title}\n${message}\n`);
    return;
  }
  spawnSync("osascript", [
    "-e",
    `display notification ${appleScriptString(message)} with title ${appleScriptString(title)}`,
  ]);
}

main().catch((error) => {
  process.stderr.write(`status notify failed: ${error?.message ?? error}\n`);
});
