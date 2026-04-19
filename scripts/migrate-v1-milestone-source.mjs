/**
 * migrate-v1-milestone-source.mjs
 *
 * Idempotent Step-2 backfill for docs/specs/backend/01-data-model.md.
 *
 * For every existing milestone under builders/{uid}/milestones/{id}:
 *   - Set `source = 'manual'` if missing.
 *   - Set `publishedAt = createdAt` if missing (spec: "existing docs are treated as pre-published").
 *   - Set `agentDrafted = false` if missing.
 *
 * Does not touch top-level `milestones` collection or legacy `submissions` —
 * those are handled by separate migrations.
 *
 * Usage:
 *   node scripts/migrate-v1-milestone-source.mjs [--dry-run]
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var.
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");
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

async function migrate() {
  const db = initFirebase();

  // collectionGroup query across all builders/{uid}/milestones
  const snap = await db.collectionGroup("milestones").get();
  console.log(`Found ${snap.size} milestone docs across all builders`);
  if (DRY_RUN) console.log("DRY RUN — no writes will be made\n");

  let updated = 0;
  let skipped = 0;
  let errors = 0;
  let batch = db.batch();
  let batchCount = 0;

  async function flushBatch() {
    if (batchCount === 0) return;
    if (!DRY_RUN) await batch.commit();
    batch = db.batch();
    batchCount = 0;
  }

  for (const doc of snap.docs) {
    try {
      const data = doc.data();

      // Only touch docs that are actually milestones under builders/{uid}/milestones.
      // (collectionGroup "milestones" is unique to this path in our schema,
      // but be defensive in case another collection of the same name is added later.)
      if (!doc.ref.path.startsWith("builders/")) {
        skipped++;
        continue;
      }

      const needsSource =
        typeof data["source"] !== "string" || data["source"].length === 0;
      const needsPublishedAt = !data["publishedAt"];
      const needsAgentDrafted = typeof data["agentDrafted"] !== "boolean";

      if (!needsSource && !needsPublishedAt && !needsAgentDrafted) {
        skipped++;
        continue;
      }

      const patch = {};
      if (needsSource) patch.source = "manual";
      if (needsAgentDrafted) patch.agentDrafted = false;
      if (needsPublishedAt) {
        // Fall back to createdAt, then to server time if createdAt is also missing.
        patch.publishedAt = data["createdAt"] ?? new Date();
      }

      const summary = Object.keys(patch).join(",");
      console.log(`  SET   ${doc.ref.path} — ${summary}`);

      batch.update(doc.ref, patch);
      batchCount++;
      updated++;

      if (batchCount >= BATCH_SIZE) await flushBatch();
    } catch (err) {
      console.error(`  ERROR ${doc.ref.path}:`, err);
      errors++;
    }
  }

  await flushBatch();

  console.log(
    `\nDone. updated=${updated} skipped=${skipped} errors=${errors}${
      DRY_RUN ? " (dry run)" : ""
    }`,
  );

  if (errors > 0) process.exit(1);
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
