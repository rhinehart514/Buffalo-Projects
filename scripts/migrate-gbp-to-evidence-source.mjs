#!/usr/bin/env node
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// One-time migration: copy Builder.gbpAccessToken + gbpStats.weeklyEngagement
// into the new evidenceSources/gbp + metrics/{id} shape. Safe to rerun.
//
// Usage: node scripts/migrate-gbp-to-evidence-source.mjs [--dry-run]
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import crypto from "node:crypto";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");

const base64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
if (!base64) {
  console.error("FIREBASE_SERVICE_ACCOUNT_BASE64 is required");
  process.exit(1);
}
if (!getApps().length) {
  initializeApp({
    credential: cert(
      JSON.parse(Buffer.from(base64, "base64").toString("utf-8")),
    ),
  });
}
const db = getFirestore();

function metricIdFor(builderId, label, periodKey) {
  const hash = crypto
    .createHash("sha256")
    .update(`${builderId}|${label}|${periodKey}`)
    .digest("hex");
  return `m_${hash.slice(0, 32)}`;
}

async function migrate() {
  const snap = await db.collection("builders").get();
  let touched = 0;
  for (const doc of snap.docs) {
    const data = doc.data();
    const encryptedToken = data.gbpAccessToken;
    const stats = data.gbpStats;
    if (!encryptedToken && !stats) continue;

    const builderId = doc.id;
    const plan = {
      writeEvidenceSource: Boolean(encryptedToken),
      metricsToWrite: [],
    };

    if (
      Array.isArray(stats?.weeklyEngagement) &&
      stats.weeklyEngagement.length
    ) {
      const now = Date.now();
      stats.weeklyEngagement.forEach((value, idx) => {
        const weeksBack = stats.weeklyEngagement.length - 1 - idx;
        const d = new Date(now - weeksBack * 7 * 24 * 3600 * 1000);
        const periodKey = `week-${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${Math.floor(d.getUTCDate() / 7)}`;
        plan.metricsToWrite.push({
          id: metricIdFor(builderId, "custom", periodKey),
          value,
          periodStart: d,
        });
      });
    }

    touched++;
    if (DRY_RUN) {
      console.log(`[dry] ${builderId}`, {
        writeEvidenceSource: plan.writeEvidenceSource,
        metrics: plan.metricsToWrite.length,
      });
      continue;
    }

    if (plan.writeEvidenceSource) {
      await db
        .collection("builders")
        .doc(builderId)
        .collection("evidenceSources")
        .doc("gbp")
        .set(
          {
            id: "gbp",
            builderId,
            provider: "gbp",
            externalId: stats?.businessName ?? builderId,
            externalHandle: stats?.businessName,
            encryptedAccessToken: encryptedToken,
            status: "connected",
            connectedAt: FieldValue.serverTimestamp(),
            syncCount: 0,
          },
          { merge: true },
        );
    }

    for (const m of plan.metricsToWrite) {
      await db
        .collection("builders")
        .doc(builderId)
        .collection("metrics")
        .doc(m.id)
        .set(
          {
            builderId,
            label: "custom",
            customLabel: "gbp_engagement",
            value: m.value,
            unit: "count",
            source: "gbp",
            periodStart: m.periodStart,
            recordedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
    }
  }
  console.log(`Touched ${touched} builders. Dry run: ${DRY_RUN}`);
}

migrate().catch((err) => {
  console.error(err);
  process.exit(1);
});
