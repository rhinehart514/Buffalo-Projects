/**
 * Pull legacy users + orphan workspace owners
 * These are the people who signed up months ago
 */

import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname2 = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname2, "../.env.local");
const envContent = readFileSync(envPath, "utf-8");
for (const line of envContent.split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eqIndex = trimmed.indexOf("=");
  if (eqIndex === -1) continue;
  const key = trimmed.slice(0, eqIndex);
  let val = trimmed.slice(eqIndex + 1);
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1);
  }
  if (!process.env[key]) process.env[key] = val;
}

delete process.env["FIRESTORE_EMULATOR_HOST"];
delete process.env["FIREBASE_AUTH_EMULATOR_URL"];

function initAdmin() {
  if (getApps().length > 0) return getFirestore();
  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_BASE64");
  const sa = JSON.parse(Buffer.from(base64, "base64").toString("utf-8")) as ServiceAccount;
  initializeApp({ credential: cert(sa) });
  return getFirestore();
}

function toDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val === "object" && val !== null && "toDate" in val) return (val as { toDate: () => Date }).toDate();
  if (typeof val === "string") return new Date(val);
  return null;
}

function fmt(val: unknown): string {
  const d = toDate(val);
  return d ? d.toISOString().split("T")[0]! : "unknown";
}

function days(val: unknown): number {
  const d = toDate(val);
  return d ? Math.floor((Date.now() - d.getTime()) / 86400000) : 999;
}

async function main() {
  const db = initAdmin();

  // ── Legacy users ──────────────────────────────────────────────────
  console.log("═══════════════════════════════════════════════════════");
  console.log("  LEGACY USERS COLLECTION (pre-accelerator signups)");
  console.log("═══════════════════════════════════════════════════════\n");

  const usersSnap = await db.collection("users").get();
  for (const doc of usersSnap.docs) {
    const d = doc.data();
    console.log(`┌─────────────────────────────────────────────────────`);
    console.log(`│ UID: ${doc.id}`);
    console.log(`│ Name: ${d["displayName"] ?? d["firstName"] ?? "(none)"} ${d["lastName"] ?? ""}`);
    console.log(`│ Email: ${d["email"] ?? "(none)"}`);
    console.log(`│ Bio: ${(d["bio"] ?? "(none)").toString().slice(0, 120)}`);
    console.log(`│ Theme: ${d["theme"] ?? "?"} | Notifications: ${d["notificationsEnabled"] ?? "?"}`);
    console.log(`│ Subscription: ${d["subscriptionTier"] ?? "free"}`);
    // Print all keys to understand structure
    console.log(`│ All fields: ${Object.keys(d).join(", ")}`);
    console.log(`└─────────────────────────────────────────────────────\n`);
  }

  // ── Orphan workspace owners — cross-reference with Firebase Auth ──
  console.log("\n═══════════════════════════════════════════════════════");
  console.log("  ORPHAN WORKSPACE DETAILS (with BMC data check)");
  console.log("═══════════════════════════════════════════════════════\n");

  const buildersSnap = await db.collection("builders").get();
  const builderUids = new Set(buildersSnap.docs.map((d) => d.id));

  const wsSnap = await db.collection("workspaces").get();
  // Group orphan workspaces by owner
  const ownerWorkspaces: Record<string, Array<{ code: string; name: string; stage: string; created: string; hasBMC: boolean; bmcFilled: number }>> = {};

  for (const doc of wsSnap.docs) {
    const d = doc.data();
    const ownerId = (d["ownerId"] ?? d["userId"]) as string | undefined;
    if (!ownerId || builderUids.has(ownerId)) continue;

    if (!ownerWorkspaces[ownerId]) ownerWorkspaces[ownerId] = [];

    // Check BMC completeness
    const bmc = d["bmcData"] as Record<string, { items: string[] }> | undefined;
    let bmcFilled = 0;
    if (bmc) {
      for (const block of Object.values(bmc)) {
        if (block?.items?.length > 0) bmcFilled++;
      }
    }

    ownerWorkspaces[ownerId].push({
      code: doc.id,
      name: (d["projectName"] ?? "(unnamed)") as string,
      stage: (d["stage"] ?? "?") as string,
      created: fmt(d["createdAt"]),
      hasBMC: bmcFilled > 0,
      bmcFilled,
    });
  }

  // For each orphan owner, try to find them in legacy users
  const usersByUid: Record<string, Record<string, unknown>> = {};
  for (const doc of usersSnap.docs) {
    usersByUid[doc.id] = doc.data();
  }

  for (const [uid, workspaceList] of Object.entries(ownerWorkspaces)) {
    const user = usersByUid[uid];
    const name = user ? (user["displayName"] ?? `${user["firstName"] ?? ""} ${user["lastName"] ?? ""}`.trim()) : "(unknown user)";
    const email = user ? (user["email"] ?? "(no email)") : "(no user record)";

    console.log(`┌─────────────────────────────────────────────────────`);
    console.log(`│ 👤 ${name}`);
    console.log(`│ Email: ${email}`);
    console.log(`│ UID: ${uid}`);
    console.log(`│ Workspaces: ${workspaceList.length}`);
    for (const ws of workspaceList) {
      console.log(`│   📓 "${ws.name}" | stage: ${ws.stage} | BMC: ${ws.bmcFilled}/9 blocks | created: ${ws.created}`);
    }
    console.log(`└─────────────────────────────────────────────────────\n`);
  }

  // ── De-duped applications ────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════════════════");
  console.log("  DE-DUPED REAL APPLICANTS (excluding test data)");
  console.log("═══════════════════════════════════════════════════════\n");

  const appsSnap = await db.collection("applications").get();
  const apps = appsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  // De-dup by email, keep most recent
  const byEmail: Record<string, Record<string, unknown>> = {};
  for (const app of apps) {
    const email = (app["email"] as string ?? "").toLowerCase();
    const existing = byEmail[email];
    if (!existing) {
      byEmail[email] = app;
    } else {
      // Keep the one with more content
      const existingContent = ((existing["whatToBuild"] as string) ?? "").length + ((existing["whyBuffaloProjects"] as string) ?? "").length;
      const newContent = ((app["whatToBuild"] as string) ?? "").length + ((app["whyBuffaloProjects"] as string) ?? "").length;
      if (newContent > existingContent) byEmail[email] = app;
    }
  }

  // Filter out test entries (single-char responses)
  const realApplicants = Object.values(byEmail).filter((app) => {
    const wtb = (app["whatToBuild"] as string) ?? "";
    const why = (app["whyBuffaloProjects"] as string) ?? "";
    return wtb.length > 5 || why.length > 5; // Not test data
  });

  // Also filter out Jacob's own test applications
  const externalApplicants = realApplicants.filter((app) => {
    const email = ((app["email"] as string) ?? "").toLowerCase();
    return !email.includes("jwrhineh") && !email.includes("rhinehart");
  });

  console.log(`Total raw applications: ${apps.length}`);
  console.log(`Unique emails: ${Object.keys(byEmail).length}`);
  console.log(`Real applicants (non-test): ${realApplicants.length}`);
  console.log(`External applicants (not Jacob): ${externalApplicants.length}\n`);

  for (const app of externalApplicants) {
    const daysAgo = days(app["createdAt"]);
    console.log(`┌─────────────────────────────────────────────────────`);
    console.log(`│ ${app["name"]} (${app["track"]})`);
    console.log(`│ Email: ${app["email"]}`);
    if (app["school"]) console.log(`│ School: ${app["school"]}`);
    console.log(`│ Applied: ${fmt(app["createdAt"])} (${daysAgo} days ago)`);
    console.log(`│`);
    console.log(`│ What to build: ${app["whatToBuild"]}`);
    if (app["startupStatus"]) console.log(`│ Startup status: ${app["startupStatus"]}`);
    console.log(`│ Why Buffalo: ${app["whyBuffaloProjects"]}`);
    if (app["heardAbout"]) console.log(`│ Heard about: ${app["heardAbout"]}`);
    const diag = app["diagnostics"] as Record<string, boolean> | undefined;
    if (diag) {
      console.log(`│ Has idea: ${diag["hasIdea"] ?? "?"} | Has product: ${diag["hasProduct"] ?? "?"} | Talked to users: ${diag["hasTalkedToUsers"] ?? "?"} | Has users: ${diag["hasUsers"] ?? "?"}`);
    }
    console.log(`└─────────────────────────────────────────────────────\n`);
  }
}

main().catch(console.error);
