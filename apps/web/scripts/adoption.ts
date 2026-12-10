// The two numbers that decide the builder side (docs/product.md, Builders,
// "What we count"), read from production. Read-only; prints counts only.
//
//   pnpm --filter @buffalo/web adoption           last 8 weeks, a table
//   pnpm --filter @buffalo/web adoption --json    the same as JSON
//
// Uses your gcloud application-default credentials, and reads ADMIN_EMAILS
// from Secret Manager (never from a host's env download) so admins are left
// out. BP_GCP_PROJECT overrides the production project.

import { execFileSync } from "node:child_process";

import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

import { readAdoption } from "../src/projectRecord/adoptionStore";

const PROJECT = process.env["BP_GCP_PROJECT"] ?? "buffalo-projects-4ca32";

function readAdminEmailsSecret(): string {
  return execFileSync(
    "gcloud",
    [
      "secrets",
      "versions",
      "access",
      "latest",
      "--secret=ADMIN_EMAILS",
      `--project=${PROJECT}`,
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  ).trim();
}

const day = (iso: string) => iso.slice(0, 10);

async function main() {
  const app = initializeApp({ projectId: PROJECT }, "adoption");
  const report = await readAdoption({
    db: getFirestore(app),
    auth: getAuth(app),
    adminEmails: readAdminEmailsSecret(),
  });
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  const current = report.weeks.at(-1)!;
  console.log(`Builder side, non-admin, week ending ${day(report.at)}`);
  console.log(
    `  Builders updated from evidence (7d):  ${current.evidenceBuilders}` +
      ` (${current.evidenceBuildersBeyondNightly} beyond the nightly site check)`,
  );
  console.log(
    `  Shared-link opens (7d):               ${current.sharedOpens} across ${current.sharesOpened} shared projects`,
  );
  console.log(
    `  Current four straight weeks:          ${report.fourStraightWeeks} of ${report.target.builders} needed by ${report.target.by}`,
  );
  console.log("");
  console.log(
    "  week starting  evidence  beyond-nightly  opens  shares-opened",
  );
  for (const week of report.weeks) {
    console.log(
      `  ${day(week.start)}     ${String(week.evidenceBuilders).padStart(8)}  ${String(week.evidenceBuildersBeyondNightly).padStart(14)}  ${String(week.sharedOpens).padStart(5)}  ${String(week.sharesOpened).padStart(13)}`,
    );
  }
  console.log("");
  console.log(
    `  Events read ${report.via === "index" ? "through the recordEvents collection-group index" : "one project at a time (collection-group index not deployed)"}.`,
  );
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
