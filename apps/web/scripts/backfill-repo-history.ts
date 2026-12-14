#!/usr/bin/env tsx
/**
 * One-time backfill (12/14): reads every attached repository's last twelve
 * weeks of commits, releases and production deploys into its project's
 * record, written by the repository's own reader, and adds agent help to
 * commits read before it was kept. Prints counts only, never a name or id.
 *
 *   pnpm --filter @buffalo/web record:backfill-history             dry run: reads GitHub, writes nothing
 *   pnpm --filter @buffalo/web record:backfill-history --execute   write
 *   ... --limit=<n>                                                stop after n projects
 *
 * Writing is idempotent and resumable: it saves where it got to after each
 * project (recordReadCursors/history-backfill), so a run GitHub stopped, or
 * one cut short with --limit, carries on from there. Run it again until it
 * says done. Needs FIREBASE_SERVICE_ACCOUNT_BASE64 (or the emulator's
 * FIRESTORE_EMULATOR_HOST), and GITHUB_TOKEN or GITHUB_CLIENT_ID with
 * GITHUB_CLIENT_SECRET for GitHub's 5,000 an hour (docs/operations.md).
 */
import { backfillRepoHistory } from "../src/projectRecord/read/refresh";
import { adminDb } from "../src/services/firebaseAdmin";

const args = process.argv.slice(2).filter((argument) => argument !== "--");
const unknown = args.filter(
  (argument) => argument !== "--execute" && !/^--limit=\d+$/u.test(argument),
);
if (unknown.length > 0) {
  console.error(`Unknown argument: ${unknown.join(" ")}`);
  process.exit(2);
}
const execute = args.includes("--execute");
const limitArg = args.find((argument) => argument.startsWith("--limit="));
const limit = limitArg ? Number(limitArg.slice(8)) : undefined;

const started = Date.now();
const result = await backfillRepoHistory(adminDb, new Date(), {
  execute,
  limit,
});
const seconds = ((Date.now() - started) / 1000).toFixed(1);

console.log(execute ? "Wrote:" : "Dry run, nothing written:");
console.log(`  projects read          ${result.projects}`);
console.log(`  repositories read      ${result.repos}`);
console.log(`  repositories missing   ${result.missing}`);
console.log(`  repositories capped    ${result.capped}`);
console.log(`  commits in 12 weeks    ${result.commits}`);
console.log(`  of them agent-helped   ${result.agentCommits}`);
console.log(`  releases in 12 weeks   ${result.releases}`);
console.log(`  production deploys     ${result.deploys}`);
console.log(
  `  new events             ${result.events}${execute ? "" : " (would be written)"}`,
);
console.log(
  `  agent help added       ${result.agentsAdded}${execute ? "" : " (would be added)"}`,
);
console.log(`  took                   ${seconds}s`);
if (result.limited) {
  console.log("GitHub said stop. Run it again later to carry on.");
} else if (!result.done) {
  console.log("Stopped at --limit. Run it again to carry on.");
} else {
  console.log("Done: every project was reached.");
}
process.exit(0);
