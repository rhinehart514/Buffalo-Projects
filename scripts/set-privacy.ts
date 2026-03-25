/**
 * set-privacy.ts
 *
 * Sets all builders to private except the specified public handle(s).
 *
 * Usage:
 *   npx tsx scripts/set-privacy.ts [--dry-run]
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var.
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");
const PUBLIC_HANDLES = ["jacob-rhinehart"];

function initFirebase() {
  if (getApps().length > 0) {
    return getFirestore();
  }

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

async function run() {
  const db = initFirebase();
  const snap = await db.collection("builders").get();

  console.log(`Found ${snap.size} builders`);
  if (DRY_RUN) {
    console.log("DRY RUN — no writes\n");
  }

  let publicCount = 0;
  let privateCount = 0;

  for (const doc of snap.docs) {
    const data = doc.data();
    const handle = (data["handle"] as string) ?? "";
    const name = (data["name"] as string) ?? "Unknown";
    const shouldBePublic = PUBLIC_HANDLES.includes(handle);

    const newPrivacy = shouldBePublic ? "public" : "private";
    const currentPrivacy = data["privacy"] as string | undefined;

    if (currentPrivacy === newPrivacy) {
      console.log(`  SKIP  ${name} (@${handle}) — already ${newPrivacy}`);
      continue;
    }

    if (DRY_RUN) {
      console.log(`  WOULD ${name} (@${handle}) → ${newPrivacy}`);
    } else {
      await db.collection("builders").doc(doc.id).update({
        privacy: newPrivacy,
        profilePublic: shouldBePublic,
        lastActiveAt: FieldValue.serverTimestamp(),
      });
      console.log(`  OK    ${name} (@${handle}) → ${newPrivacy}`);
    }

    if (shouldBePublic) {
      publicCount++;
    } else {
      privateCount++;
    }
  }

  console.log(`\nDone. Public: ${publicCount}, Private: ${privateCount}`);
}

run().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
