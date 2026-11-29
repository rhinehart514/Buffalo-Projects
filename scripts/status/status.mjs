#!/usr/bin/env node
// Founder ops status: one read-only snapshot of the refresh, data freshness,
// production, work waiting on the maintainer, owed setup, trust and usage.
//
//   pnpm status           human summary (red, waiting on you, numbers)
//   pnpm status --json    the full JSON instead
//   pnpm status --quiet   print nothing unless something is red
//
// Writes ~/Library/Logs/buffalo-projects/status/status-YYYY-MM-DD.json and
// latest.json (history is kept). Exits 1 when any item is red.
// See docs/operations.md#status.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { collectStatus, STATUS_DIR } from "./collect.mjs";
import { renderSummary } from "./render.mjs";

export function localDate(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function writeStatus(status, now = new Date()) {
  try {
    mkdirSync(STATUS_DIR, { recursive: true });
    const body = `${JSON.stringify(status, null, 2)}\n`;
    const dated = join(STATUS_DIR, `status-${localDate(now)}.json`);
    writeFileSync(dated, body);
    writeFileSync(join(STATUS_DIR, "latest.json"), body);
    return dated;
  } catch (error) {
    process.stderr.write(`Could not write status files: ${error.message}\n`);
    return null;
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const now = new Date();
  const status = await collectStatus({ now, fetchRemote: !args.has("--no-fetch") });
  const written = writeStatus(status, now);

  if (args.has("--json")) {
    process.stdout.write(`${JSON.stringify(status, null, 2)}\n`);
  } else if (args.has("--quiet")) {
    for (const alert of status.red) process.stdout.write(`RED ${alert.text}\n`);
  } else {
    process.stdout.write(`${renderSummary(status).join("\n")}\n`);
    if (written) process.stdout.write(`\nSaved ${written}\n`);
  }
  process.exitCode = status.red.length > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`status failed: ${error?.stack ?? error}\n`);
    process.exitCode = 2;
  });
}
