// Read-only dry run: maps production's builder-side records onto the project
// record and proves every row lands in exactly one bucket. It writes nothing.
// Applying the plan is a separate step that needs Jacob's explicit approval.
//
//   pnpm --filter @buffalo/web exec tsx scripts/project-record-backfill.ts --project <gcp-project> [--json]
//
// Uses your gcloud application-default credentials.

import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import { ledgerBalances, planBackfill } from "../src/projectRecord/backfill";
import { readLegacyInput } from "../src/projectRecord/legacy";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main() {
  const projectId = arg("--project");
  if (!projectId) {
    throw new Error("Pass --project <gcp project id>");
  }
  const db = getFirestore(initializeApp({ projectId }, "record-backfill"));
  const input = await readLegacyInput(db);
  const plan = planBackfill(input);
  const balanced = ledgerBalances(plan, input);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ balanced, ...plan }, null, 2));
  } else {
    console.log(`Ledger balances: ${balanced ? "yes" : "NO"}`);
    for (const [kind, buckets] of Object.entries(plan.ledger)) {
      console.log(`  ${kind.padEnd(12)} ${JSON.stringify(buckets)}`);
    }
    console.log(
      `Projects planned: ${plan.projects.length}; source conflicts: ${plan.sourceConflicts.length}; entries that were public: ${plan.previouslyPublicEntries}`,
    );
    console.log("Needs a person:");
    for (const reason of plan.reasons.filter(
      (r) => r.bucket === "needs-person",
    )) {
      console.log(`  [${reason.kind}] ${reason.id}: ${reason.reason}`);
    }
  }
  process.exitCode = balanced ? 0 : 1;
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
