/**
 * migrate-v1-weekly-milestones.mjs
 *
 * Idempotent Step-3 migration for docs/specs/backend/01-data-model.md.
 *
 * Copies legacy WeeklyMilestone docs (top-level `submissions` collection)
 * into the new `builders/{uid}/milestones/{id}` subcollection.
 *
 * Spec invariants:
 *   - source: 'manual'
 *   - publishedAt: submittedAt (existing weekly submissions were always public)
 *   - createdAt: submittedAt
 *   - agentDrafted: false
 *   - photos  →  photoUrls
 *   - cohortId inferred from the builder doc at migration time
 *   - projectId inferred from builder.defaultProjectId at migration time
 *
 * Idempotent via deterministic new milestone ID: `migrated_{submissionDocId}`.
 * If that doc already exists in the new subcollection, the submission is skipped.
 *
 * Does NOT delete the `submissions` collection. A 30-day sunset follows,
 * then run scripts/drop-v1-weekly-milestones.mjs.
 *
 * Usage:
 *   node scripts/migrate-v1-weekly-milestones.mjs [--dry-run]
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
  const snap = await db.collection("submissions").get();
  console.log(`Found ${snap.size} legacy submissions`);
  if (DRY_RUN) console.log("DRY RUN — no writes will be made\n");

  // Cache builder lookups so we don't read the same builder N times.
  const builderCache = new Map();
  async function getBuilder(builderId) {
    if (builderCache.has(builderId)) return builderCache.get(builderId);
    const builderSnap = await db.collection("builders").doc(builderId).get();
    const data = builderSnap.exists ? builderSnap.data() : null;
    builderCache.set(builderId, data);
    return data;
  }

  let migrated = 0;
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
      const weekly = doc.data();
      const builderId = weekly["builderId"];
      if (typeof builderId !== "string" || builderId.length === 0) {
        console.log(`  SKIP  ${doc.id} — missing builderId`);
        skipped++;
        continue;
      }

      const newId = `migrated_${doc.id}`;
      const newRef = db
        .collection("builders")
        .doc(builderId)
        .collection("milestones")
        .doc(newId);

      const existing = await newRef.get();
      if (existing.exists) {
        skipped++;
        continue;
      }

      const builder = await getBuilder(builderId);
      const submittedAt = weekly["submittedAt"] ?? new Date();

      const payload = {
        builderId,
        shipped: weekly["shipped"] ?? "",
        learned: weekly["learned"] ?? "",
        next: weekly["next"] ?? "",
        comments: Array.isArray(weekly["comments"]) ? weekly["comments"] : [],
        source: "manual",
        agentDrafted: false,
        createdAt: submittedAt,
        publishedAt: submittedAt,
      };

      if (Array.isArray(weekly["evidenceLinks"])) {
        payload.evidenceLinks = weekly["evidenceLinks"];
      }
      if (Array.isArray(weekly["photos"]) && weekly["photos"].length > 0) {
        payload.photoUrls = weekly["photos"];
      }
      if (typeof weekly["week"] === "number") payload.week = weekly["week"];
      if (typeof weekly["podId"] === "string") payload.podId = weekly["podId"];

      // Infer from builder at migration time.
      if (builder) {
        if (typeof builder["cohortId"] === "string") {
          payload.cohortId = builder["cohortId"];
        }
        if (typeof builder["defaultProjectId"] === "string") {
          payload.projectId = builder["defaultProjectId"];
        }
      }

      console.log(
        `  COPY  submissions/${doc.id} → builders/${builderId}/milestones/${newId}`,
      );

      batch.set(newRef, payload);
      batchCount++;
      migrated++;

      if (batchCount >= BATCH_SIZE) await flushBatch();
    } catch (err) {
      console.error(`  ERROR ${doc.id}:`, err);
      errors++;
    }
  }

  await flushBatch();

  console.log(
    `\nDone. migrated=${migrated} skipped=${skipped} errors=${errors}${
      DRY_RUN ? " (dry run)" : ""
    }`,
  );

  if (errors > 0) process.exit(1);
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
