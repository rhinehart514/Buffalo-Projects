import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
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

async function main() {
  const snap = await db.collection("builders").where("cohort", "==", "spring-2026").get();
  console.log(`\n🎓 SPRING 2026 COHORT — ${snap.size} members\n`);
  console.log("Handle".padEnd(30) + "Name".padEnd(25) + "Mode".padEnd(10) + "Track".padEnd(12) + "Project");
  console.log("─".repeat(110));
  for (const d of snap.docs) {
    const data = d.data();
    const handle = ("@" + (data["handle"] as string)).padEnd(30);
    const name = ((data["name"] as string) ?? "").padEnd(25);
    const mode = ((data["mode"] as string) ?? "").padEnd(10);
    const track = ((data["track"] as string) ?? "").padEnd(12);
    const project = ((data["projectTitle"] as string) ?? "(none)").slice(0, 40);
    console.log(`${handle}${name}${mode}${track}${project}`);
  }

  // Also check applications status
  const appsSnap = await db.collection("applications").get();
  const accepted = appsSnap.docs.filter(d => d.data()["status"] === "accepted").length;
  const pending = appsSnap.docs.filter(d => d.data()["status"] === "pending").length;
  console.log(`\n📋 Applications: ${accepted} accepted, ${pending} still pending, ${appsSnap.size} total`);
}

main().catch(console.error);
