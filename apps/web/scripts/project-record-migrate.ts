// Moves legacy builder records into the project record. Without --apply it
// only reads: it prints the plan and what the record already holds.
//
//   pnpm --filter @buffalo/web exec tsx scripts/project-record-migrate.ts \
//     --target emulator|production [--project <gcp project>] \
//     [--decisions <file.json>] [--apply | --rollback] [--json]
//
// Writing to production also needs --i-have-a-firestore-export gs://<bucket>/<path>,
// taken just before the run. Production apply is a founder decision.

import { readFile } from "node:fs/promises";

import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

import { readLegacyInput } from "../src/projectRecord/legacy";
import {
  applyMigration,
  LEDGER_ROWS,
  migrationDecisionsSchema,
  planMigration,
  rollbackMigration,
  verifyMigration,
  type MigrationLedger,
} from "../src/projectRecord/migrate";

const PRODUCTION_PROJECT = "buffalo-projects-4ca32";
const EMULATOR_PROJECT = "demo-buffalo-record";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}
const flag = (name: string) => process.argv.includes(name);

function refuse(message: string): never {
  throw new Error(`Refusing: ${message}`);
}

function settings() {
  const target = arg("--target");
  if (target !== "emulator" && target !== "production") {
    refuse("pass --target emulator or --target production");
  }
  const writes = flag("--apply") || flag("--rollback");
  if (flag("--apply") && flag("--rollback")) {
    refuse("--apply and --rollback are separate runs");
  }
  const emulatorHost = process.env["FIRESTORE_EMULATOR_HOST"];
  if (target === "emulator" && !emulatorHost) {
    refuse("--target emulator needs FIRESTORE_EMULATOR_HOST");
  }
  if (target === "production" && emulatorHost) {
    refuse("unset FIRESTORE_EMULATOR_HOST for --target production");
  }
  const exportPath = arg("--i-have-a-firestore-export");
  if (
    target === "production" &&
    writes &&
    !/^gs:\/\/[a-z0-9._-]+\/\S+$/u.test(exportPath ?? "")
  ) {
    refuse(
      "writing to production needs --i-have-a-firestore-export gs://<bucket>/<path> from just before this run",
    );
  }
  const projectId =
    arg("--project") ??
    (target === "production" ? PRODUCTION_PROJECT : EMULATOR_PROJECT);
  return { target, projectId, exportPath };
}

function printLedger(title: string, ledger: MigrationLedger) {
  console.log(`${title}: ${ledger.balanced ? "balanced" : "DIVERGES"}`);
  for (const row of LEDGER_ROWS) {
    const { planned, written } = ledger.rows[row];
    const mark = planned === written ? "" : "  <-- differs";
    console.log(
      `  ${row.padEnd(22)} planned ${String(planned).padStart(4)}  in record ${String(written).padStart(4)}${mark}`,
    );
  }
}

async function main() {
  const { target, projectId } = settings();
  const decisionsPath = arg("--decisions");
  const decisions = migrationDecisionsSchema.parse(
    decisionsPath ? JSON.parse(await readFile(decisionsPath, "utf8")) : {},
  );
  const db = getFirestore(initializeApp({ projectId }, "record-migrate"));
  const now = new Date();
  const input = await readLegacyInput(db);
  const plan = planMigration(input, decisions, now);
  if (!plan.balanced) {
    console.error("The legacy rows do not balance into buckets; stopping.");
    process.exitCode = 1;
    return;
  }

  if (flag("--rollback")) {
    const result = await rollbackMigration(db, plan);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.kept.length ? 1 : 0;
    return;
  }

  const before = await verifyMigration(db, plan);
  const applied = flag("--apply") ? await applyMigration(db, plan, now) : null;
  const after = applied ? await verifyMigration(db, plan) : before;

  if (flag("--json")) {
    console.log(
      JSON.stringify(
        {
          target,
          backfill: plan.backfill.ledger,
          ledger: after,
          applied,
          reasons: plan.backfill.reasons.filter(
            (r) => r.bucket === "needs-person",
          ),
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`Target: ${target} (${projectId})`);
    for (const [kind, buckets] of Object.entries(plan.backfill.ledger)) {
      console.log(`  ${kind.padEnd(12)} ${JSON.stringify(buckets)}`);
    }
    console.log(
      `Projects: ${plan.steps.length} (${plan.steps.filter((s) => s.kind === "unsorted").length} Unsorted activity); source conflicts: ${plan.backfill.sourceConflicts.length}; entries that were public, now private: ${plan.backfill.previouslyPublicEntries}`,
    );
    printLedger(applied ? "After apply" : "Record today", after);
    if (applied) {
      console.log(
        `Writes this run: ${applied.writes}${applied.problems.length ? `; problems:\n  ${applied.problems.join("\n  ")}` : ""}`,
      );
    } else {
      console.log("Dry run: nothing written. Pass --apply to write.");
    }
  }
  process.exitCode = applied && !after.balanced ? 1 : 0;
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
