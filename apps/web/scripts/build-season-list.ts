#!/usr/bin/env tsx
/**
 * The Build Season demand ledger and send lists.
 *
 *   pnpm build-season:list                          asks per piece, ranked
 *   pnpm build-season:list --piece events --stage testing
 *                                                   print who to email, one per line
 *
 * Needs FIREBASE_SERVICE_ACCOUNT_BASE64.
 */
import {
  BuildSeasonRecordSchema,
  demandLedger,
  recipients,
} from "../src/buildSeason/ledger";
import {
  BUILD_SEASON_NOTIFY_WHEN,
  BUILD_SEASON_PIECE_IDS,
} from "../src/buildSeason/pieces";
import { adminDb } from "../src/services/firebaseAdmin";

function flag(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main(): Promise<void> {
  const snapshot = await adminDb.collection("buildSeasonInterest").get();
  let unreadable = 0;
  const records = snapshot.docs.flatMap((doc) => {
    const parsed = BuildSeasonRecordSchema.safeParse(doc.data());
    if (!parsed.success) {
      unreadable += 1;
      return [];
    }
    return [parsed.data];
  });

  const piece = BUILD_SEASON_PIECE_IDS.find((id) => id === flag("piece"));
  const stage = BUILD_SEASON_NOTIFY_WHEN.find((when) => when === flag("stage"));
  if (piece && stage) {
    process.stdout.write(`${recipients(records, piece, stage).join("\n")}\n`);
    return;
  }

  const emails = new Set(records.map((record) => record.email));
  process.stdout.write(
    `${records.length} sign-ups from ${emails.size} addresses` +
      (unreadable ? ` (${unreadable} unreadable)` : "") +
      "\n\n",
  );
  console.table(demandLedger(records, new Date()));
}

await main();
