#!/usr/bin/env tsx
/**
 * Gives ended events the facts their page needs (host, name, venue, link)
 * when the ledger folded them without. Their event pages answer 200 only
 * once the ledger holds those facts; until then they move to their series
 * or topic.
 *
 *   npx tsx scripts/backfill-ended-events.ts --events=<events artifact.json>...
 *                                            [--ledger=<path>] [--write]
 *
 * --events takes any older events artifact that still lists the event (an
 * earlier store version or a committed buffalo-events.json). Dry run by
 * default. Only a missing `ended` is filled; nothing else in the ledger
 * changes. In storage mode the published ledger is the store's current
 * version: pull it, backfill the pulled copy, and publish it as a new version.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicJsonWrite } from "./atomic-write";

import { EventIdentityArtifactSchema } from "../src/changes/events";
import { FirstSeenLedgerSchema } from "../src/changes/firstSeen";
import { backfillEndedEntries } from "../src/changes/snapshotChanges";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function options(name: string): string[] {
  return process.argv
    .filter((argument) => argument.startsWith(`--${name}=`))
    .map((argument) => argument.slice(name.length + 3));
}

const ledgerPath = resolve(
  options("ledger")[0] ?? join(appRoot, "src", "data", "first-seen.json"),
);
const artifacts = options("events");
if (artifacts.length === 0 || !existsSync(ledgerPath)) {
  throw new Error("Pass --events=<artifact.json> and an existing ledger");
}
const ledger = FirstSeenLedgerSchema.parse(
  JSON.parse(readFileSync(ledgerPath, "utf8")),
);
let events = ledger.events;
for (const path of artifacts) {
  const artifact = EventIdentityArtifactSchema.parse(
    JSON.parse(readFileSync(resolve(path), "utf8")),
  );
  events = backfillEndedEntries(events, artifact.records);
}
const filled = Object.keys(events).filter(
  (id) => events[id]?.ended && !ledger.events[id]?.ended,
);
console.log(`${filled.length} ended events would gain their facts`);
for (const id of filled) {
  console.log(`  ${id}`);
}
if (process.argv.includes("--write")) {
  atomicJsonWrite(ledgerPath, { ...ledger, events });
  console.log(`Wrote ${ledgerPath}`);
}
