/**
 * drop-v1-builder-deprecated-fields.mjs
 *
 * Final step of docs/specs/backend/01-data-model.md §Migration Plan Step 4.
 *
 * Hard-deletes `projectTitle` and `projectDescription` from every builder doc
 * via FieldValue.delete(). These fields were removed from the Builder type and
 * all application code in the same commit; this script cleans up existing data.
 *
 * Preconditions (must all be true before running):
 *   1. scripts/migrate-to-multi-project.ts has been run so every builder has a
 *      project in builders/{uid}/projects + a defaultProjectId pointing at it.
 *   2. The application code no longer reads or writes projectTitle/projectDescription
 *      (current main as of this script's commit).
 *
 * Idempotent: docs without the fields are skipped.
 *
 * DESTRUCTIVE. Requires --confirm flag.
 *
 * Usage:
 *   node scripts/drop-v1-builder-deprecated-fields.mjs              # preview only
 *   node scripts/drop-v1-builder-deprecated-fields.mjs --confirm    # perform delete
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var.
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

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
  const snap = await db.collection("builders").get();
  console.log(`Scanning ${snap.size} builders`);

  let candidates = 0;
  let missingDefault = 0;
  for (const doc of snap.docs) {
    const data = doc.data();
    const hasLegacyFields =
      "projectTitle" in data || "projectDescription" in data;
    if (!hasLegacyFields) continue;
    candidates++;
    if (typeof data["defaultProjectId"] !== "string") missingDefault++;
  }

  console.log(`  with legacy fields: ${candidates}`);
  console.log(`  missing defaultProjectId: ${missingDefault}`);

  if (missingDefault > 0) {
    console.error(
      "\nRefusing to run: some builders lack defaultProjectId.\n" +
        "Run scripts/migrate-to-multi-project.ts first.",
    );
    process.exit(1);
  }

  if (!CONFIRM) {
    console.log("\nPreview mode — no writes performed.");
    console.log("Pass --confirm to hard-delete.");
    return;
  }

  let updated = 0;
  let batch = db.batch();
  let batchCount = 0;

  async function flushBatch() {
    if (batchCount === 0) return;
    await batch.commit();
    batch = db.batch();
    batchCount = 0;
  }

  for (const doc of snap.docs) {
    const data = doc.data();
    const hasLegacyFields =
      "projectTitle" in data || "projectDescription" in data;
    if (!hasLegacyFields) continue;

    batch.update(doc.ref, {
      projectTitle: FieldValue.delete(),
      projectDescription: FieldValue.delete(),
    });
    batchCount++;
    updated++;
    if (batchCount >= BATCH_SIZE) await flushBatch();
  }

  await flushBatch();

  console.log(`\nDone. updated=${updated}`);
}

drop().catch((err) => {
  console.error("Drop failed:", err);
  process.exit(1);
});
