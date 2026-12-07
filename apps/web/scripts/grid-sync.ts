// Syncs the Automation Grid into the project record through the public API.
// Dry run by default: it reads both sides and prints the plan. --apply writes.
//
//   GRID_URL=http://<grid-host>:8093 BUFFALO_API_URL=https://… BUFFALO_TOKEN=bpk_… \
//     pnpm --filter @buffalo/web exec tsx scripts/grid-sync.ts [--apply] [--verbose] [--json]
//
// BUFFALO_TOKEN is an agent key with read, record, loops, sources and manage
// scopes. Keep using the same key: it is the namespace that makes reruns no-ops.

import { gridPlanWrites } from "../src/projectRecord/gridSync";
import { runGridSync } from "../src/projectRecord/gridSyncClient";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Set ${name}`);
  }
  return value;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const run = await runGridSync({
    gridUrl: required("GRID_URL"),
    apiUrl: required("BUFFALO_API_URL"),
    token: required("BUFFALO_TOKEN"),
    apply,
  });
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(run, null, 2));
  } else {
    const { counts } = run;
    console.log(
      `Plan (${apply ? "applying" : "dry run"}): ${counts.projects} grid projects, ${counts.creates} to create, ${counts.statusChanges} status changes, ${counts.sources} sources`,
    );
    console.log(
      `  events ${counts.events}: ${counts.findings} findings, ${counts.checks} checks, ${counts.tasks} tasks, ${counts.stageNotes} stage notes; ${counts.loopCloses} loops to close`,
    );
    for (const [kind, count] of Object.entries(counts.notices)) {
      console.log(`  notice ${kind}: ${count}`);
    }
    if (process.argv.includes("--verbose")) {
      for (const project of run.plan.projects) {
        console.log(
          `  ${project.slug}: ${project.create ? "create" : project.projectId}, ${project.events.length} events, ${project.closeLoops.length} closes, ${project.attach.length} sources`,
        );
      }
      for (const notice of run.plan.notices) {
        console.log(`  ${JSON.stringify(notice)}`);
      }
    }
    if (gridPlanWrites(counts) === 0) {
      console.log("The record already matches the Grid.");
    }
  }
  const applied = run.applied;
  if (applied) {
    console.log(
      `Applied: ${applied.created} created, ${applied.sources} sources, ${applied.statusChanges} status changes, ${applied.recorded} events recorded (${applied.duplicates} already there), ${applied.loopsClosed} loops closed`,
    );
    for (const taken of applied.taken) {
      console.log(`  site already on another project: ${taken}`);
    }
    if (applied.remaining.length) {
      console.error(
        `Partial: ${applied.remaining.length} items did not apply. Rerun to retry them; clientIds make it safe.`,
      );
      for (const line of applied.remaining) {
        console.error(`  ${line}`);
      }
      process.exitCode = 1;
    }
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
