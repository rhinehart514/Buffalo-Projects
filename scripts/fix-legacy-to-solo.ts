/**
 * Fix legacy users to solo mode (not cohort)
 * Only applicants should be cohort members
 */
import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname2 = dirname(fileURLToPath(import.meta.url));
const envContent = readFileSync(resolve(__dirname2, "../.env.local"), "utf-8");
for (const line of envContent.split("\n")) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const eq = t.indexOf("=");
  if (eq === -1) continue;
  const k = t.slice(0, eq);
  let v = t.slice(eq + 1);
  if ((v.startsWith('"') && v.endsWith('"'))) v = v.slice(1, -1);
  if (!process.env[k]) process.env[k] = v;
}
delete process.env["FIRESTORE_EMULATOR_HOST"];
delete process.env["FIREBASE_AUTH_EMULATOR_URL"];

const sa = JSON.parse(Buffer.from(process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"]!, "base64").toString()) as ServiceAccount;
if (!getApps().length) initializeApp({ credential: cert(sa) });
const db = getFirestore();

// Legacy user UIDs (from Plan B migration)
const legacyUids = [
  "JQBvIUKk9GRp0uWMyeKJuqmbMAR2", // Daniel Dreizin
  "SmP4tCQVZUa5xtrGDPP17Hxyr4u2", // Marshall Rhinehart
  "YjanVFVzJJd41bFpof6CdDgV3rf2", // Jason Bartz
  "dHDMY0e4I7ZJZaryQBGhCqm2YEi1", // Matt Morgan
  "eH9vnnXUcPf3aLW0aoPD17mzhS53", // Nathaniel Levy
  "hzLVJqh47gNNjP82qk8Ky2sh6zj1", // Noah Owsiany
  "rNb2G9esNLf8UsXAAZQXxKCwm4k2", // Jonathan Garriques
];

async function main() {
  for (const uid of legacyUids) {
    const ref = db.collection("builders").doc(uid);
    const snap = await ref.get();
    if (!snap.exists) {
      console.log(`⏭️  ${uid} — not found, skipping`);
      continue;
    }
    const data = snap.data()!;
    await ref.update({
      mode: "solo",
      cohort: FieldValue.delete(),
      currentWeek: FieldValue.delete(),
    });
    console.log(`✅ ${data["name"]} (@${data["handle"]}) → solo mode (removed cohort)`);
  }

  // Verify
  const cohortSnap = await db.collection("builders").where("cohort", "==", "spring-2026").get();
  const soloSnap = await db.collection("builders").where("mode", "==", "solo").get();
  console.log(`\n📊 Cohort members: ${cohortSnap.size}`);
  console.log(`📊 Solo members: ${soloSnap.size}`);

  console.log("\nCohort:");
  for (const d of cohortSnap.docs) {
    console.log(`  @${d.data()["handle"]} — ${d.data()["name"]}`);
  }
  console.log("\nSolo:");
  for (const d of soloSnap.docs) {
    console.log(`  @${d.data()["handle"]} — ${d.data()["name"]}`);
  }
}

main().catch(console.error);
