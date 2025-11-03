#!/usr/bin/env node
/**
 * Purge script for legacy public_projects docs containing private fields.
 * Requires firebase-admin. Run with service account credentials.
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccount.json \
 *   node scripts/purge-public-projects.mjs --project your-project-id --dry-run
 *
 * Add --write to apply changes.
 */
import process from "node:process";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur) => {
    const [k, v] = cur.startsWith("--")
      ? [cur.replace(/^--/, ""), true]
      : [cur, true];
    acc.push([k, v]);
    return acc;
  }, /** @type {Array<[string, any]>} */ ([])),
);

const projectId =
  args.project || process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT;
const dryRun = !args.write;

const allowedKeys = new Set([
  "code",
  "projectName",
  "description",
  "projectDescription",
  "createdAt",
  "lastModified",
  "isPublic",
  "viewCount",
  "likeCount",
  "commentCount",
  "publicLink",
  "category",
  "stage",
  "location",
  "tags",
  "teamMembers",
  "milestones",
  "assets",
  "embeds",
  "creator",
  "publishedAt",
]);

async function run() {
  let admin;
  try {
    admin = await import("firebase-admin");
  } catch {
    console.error("\nError: firebase-admin is not installed.");
    console.error("Install with: npm i -D firebase-admin");
    process.exit(2);
  }

  if (!projectId) {
    console.error("Error: --project <id> is required or set GCLOUD_PROJECT");
    process.exit(2);
  }

  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.warn(
      "Warning: GOOGLE_APPLICATION_CREDENTIALS not set. Ensure ADC is configured.",
    );
  }

  if (admin.getApps && admin.getApps().length === 0) {
    admin.initializeApp({ projectId });
  } else if (!admin.apps || admin.apps.length === 0) {
    admin.initializeApp({ projectId });
  }

  const db = admin.firestore();
  const batchSize = 500;
  let processed = 0;
  let modified = 0;

  console.log(
    `Scanning collection public_projects in project ${projectId} (dryRun=${dryRun})...`,
  );
  const snapshot = await db.collection("public_projects").get();
  for (const doc of snapshot.docs) {
    processed++;
    const data = doc.data();
    const keys = Object.keys(data);
    const disallowed = keys.filter((k) => !allowedKeys.has(k));
    if (disallowed.length > 0) {
      modified++;
      console.log(` - ${doc.id} removing: ${disallowed.join(", ")}`);
      if (!dryRun) {
        const update = {};
        for (const k of disallowed) {
          update[k] = admin.firestore.FieldValue.delete();
        }
        await doc.ref.update(update);
      }
    }
  }

  console.log(
    `\nDone. Processed=${processed}, Affected=${modified}, dryRun=${dryRun}`,
  );
  if (dryRun) {
    console.log("Re-run with --write to apply changes.");
  }
}

run().catch((err) => {
  console.error("Purge failed:", err);
  process.exit(1);
});
