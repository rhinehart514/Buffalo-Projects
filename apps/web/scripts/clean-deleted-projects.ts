#!/usr/bin/env tsx
/**
 * One-time cleanup: what projects deleted before 2027 left behind. Finished
 * handoffs, handoff rules, routes and their records, a team's table values and
 * asks, and the addresses a deleted project still held. Nothing of a project
 * that exists is touched. Prints counts only, never a name or id.
 *
 *   pnpm --filter @buffalo/web record:clean-deleted             dry run: writes nothing
 *   pnpm --filter @buffalo/web record:clean-deleted --execute   delete them
 *
 * Needs FIREBASE_SERVICE_ACCOUNT_BASE64, or the emulator's
 * FIRESTORE_EMULATOR_HOST. Safe to run again: each record is checked once more
 * as it is deleted.
 */
import {
  findLeftovers,
  removeLeftover,
} from "../src/projectRecord/deletedLeftovers";
import { adminDb } from "../src/services/firebaseAdmin";

const args = process.argv.slice(2).filter((argument) => argument !== "--");
if (args.some((argument) => argument !== "--execute")) {
  console.error(`Unknown argument: ${args.join(" ")}`);
  process.exit(2);
}
const execute = args.includes("--execute");

const left = await findLeftovers(adminDb);
const counts = new Map<string, number>();
for (const one of left) {
  if (!execute || (await removeLeftover(adminDb, one))) {
    counts.set(one.collection, (counts.get(one.collection) ?? 0) + 1);
  }
}
console.log(execute ? "Deleted:" : "Dry run, nothing deleted:");
for (const [collection, count] of counts) {
  console.log(`  ${collection.padEnd(24)} ${count}`);
}
if (counts.size === 0) {
  console.log("  nothing left behind");
}
process.exit(0);
