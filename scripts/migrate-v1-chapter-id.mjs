/**
 * migrate-v1-chapter-id.mjs
 *
 * Idempotent Step-1 backfill for docs/specs/backend/01-data-model.md.
 *
 * For every builder doc:
 *   - Set `chapterId = 'buffalo-flagship'` if missing.
 *   - Set `evidenceTrack` inferred from existing `track` + GitHub presence, if missing.
 *
 * Track → evidenceTrack mapping (spec §01):
 *   builder  → code
 *   creator  → content
 *   explorer → impact
 *   operator → service
 * Override: any builder with a connected GitHub (githubUsername or githubAccessToken)
 * gets `code` regardless of `track`, since that's what the evidence actually shows.
 *
 * Usage:
 *   node scripts/migrate-v1-chapter-id.mjs [--dry-run]
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var.
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");
const DEFAULT_CHAPTER_ID = "buffalo-flagship";
const BATCH_SIZE = 400; // Firestore allows 500 writes per batch; leave headroom.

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

function inferEvidenceTrack(data) {
  const hasGitHub =
    typeof data.githubUsername === "string" && data.githubUsername.length > 0;
  const hasGitHubToken =
    typeof data.githubAccessToken === "string" &&
    data.githubAccessToken.length > 0;
  if (hasGitHub || hasGitHubToken) return "code";

  switch (data.track) {
    case "creator":
      return "content";
    case "explorer":
      return "impact";
    case "operator":
      return "service";
    case "builder":
    default:
      return "code";
  }
}

async function migrate() {
  const db = initFirebase();
  const buildersSnap = await db.collection("builders").get();

  console.log(`Found ${buildersSnap.size} builders`);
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

  for (const builderDoc of buildersSnap.docs) {
    const uid = builderDoc.id;
    const data = builderDoc.data();
    const name = data.name ?? "Unknown";

    try {
      const needsChapter =
        typeof data.chapterId !== "string" || data.chapterId.length === 0;
      const needsTrack =
        typeof data.evidenceTrack !== "string" ||
        data.evidenceTrack.length === 0;

      if (!needsChapter && !needsTrack) {
        skipped++;
        continue;
      }

      const patch = {};
      if (needsChapter) patch.chapterId = DEFAULT_CHAPTER_ID;
      if (needsTrack) patch.evidenceTrack = inferEvidenceTrack(data);

      const summary = Object.entries(patch)
        .map(([k, v]) => `${k}=${v}`)
        .join(", ");
      console.log(`  SET   ${name} (${uid}) — ${summary}`);

      batch.update(builderDoc.ref, patch);
      batchCount++;
      updated++;

      if (batchCount >= BATCH_SIZE) await flushBatch();
    } catch (err) {
      console.error(`  ERROR ${name} (${uid}):`, err);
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
