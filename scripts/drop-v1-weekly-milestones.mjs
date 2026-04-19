/**
 * drop-v1-weekly-milestones.mjs
 *
 * Final step of docs/specs/backend/01-data-model.md §Migration Plan Step 3.
 *
 * DELETES all documents in the top-level `submissions` collection.
 *
 * Preconditions (must all be true before running):
 *   1. scripts/migrate-v1-weekly-milestones.mjs has been run successfully.
 *   2. All UI code paths have been cut over to read from
 *      builders/{uid}/milestones subcollection instead of submissions.
 *   3. 30-day sunset window has elapsed without incident reports.
 *
 * This script is DESTRUCTIVE. It will not run without an explicit --confirm flag,
 * and prints a row-count preview before deletion.
 *
 * Usage:
 *   node scripts/drop-v1-weekly-milestones.mjs              # preview only
 *   node scripts/drop-v1-weekly-milestones.mjs --confirm    # perform delete
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var.
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const CONFIRM = process.argv.includes("--confirm");
const BATCH_SIZE = 400;

function initFirebase() {
  if (getApps().length > 0) return getFirestore();

  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is required");
  }

  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  );

  initializeApp({ credential: cert(serviceAccount) });
  return getFirestore();
}

async function drop() {
  const db = initFirebase();
  const snap = await db.collection("submissions").get();
  console.log(`Found ${snap.size} submissions to drop`);

  if (!CONFIRM) {
    console.log("\nPreview mode — no deletions performed.");
    console.log("Pass --confirm to delete.");
    return;
  }

  let deleted = 0;
  let batch = db.batch();
  let batchCount = 0;

  async function flushBatch() {
    if (batchCount === 0) return;
    await batch.commit();
    batch = db.batch();
    batchCount = 0;
  }

  for (const doc of snap.docs) {
    batch.delete(doc.ref);
    batchCount++;
    deleted++;
    if (batchCount >= BATCH_SIZE) await flushBatch();
  }

  await flushBatch();

  console.log(`\nDone. deleted=${deleted}`);
}

drop().catch((err) => {
  console.error("Drop failed:", err);
  process.exit(1);
});
