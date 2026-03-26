/**
 * BUFFALO PROJECTS — Full Migration & Activation
 *
 * Plan A: Convert all real pending applicants → builders (cohort mode)
 * Plan B: Migrate legacy users with workspaces → builders (cohort mode)
 *
 * Everyone gets: mode="cohort", cohort="spring-2026", currentWeek=1
 * Applications marked as accepted.
 * Legacy workspaces linked to new builder profiles.
 */

import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

// ── Load env ────────────────────────────────────────────────────────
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
  if (getApps().length > 0) return { db: getFirestore(), auth: getAuth() };
  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_BASE64");
  const sa = JSON.parse(Buffer.from(base64, "base64").toString("utf-8")) as ServiceAccount;
  initializeApp({ credential: cert(sa) });
  return { db: getFirestore(), auth: getAuth() };
}

function makeHandle(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function ensureHandleUnique(db: FirebaseFirestore.Firestore, handle: string): Promise<string> {
  const snap = await db.collection("builders").where("handle", "==", handle).limit(1).get();
  if (snap.empty) return handle;
  // Append a number
  for (let i = 2; i < 100; i++) {
    const candidate = `${handle}-${i}`;
    const check = await db.collection("builders").where("handle", "==", candidate).limit(1).get();
    if (check.empty) return candidate;
  }
  return `${handle}-${Date.now()}`;
}

async function main() {
  const { db, auth } = initAdmin();

  const results: { name: string; email: string; action: string; handle: string; uid: string }[] = [];
  const errors: { name: string; email: string; error: string }[] = [];

  // ── Load existing builders to avoid duplicates ────────────────────
  const existingSnap = await db.collection("builders").get();
  const existingEmails = new Set(existingSnap.docs.map(d => (d.data()["email"] as string ?? "").toLowerCase()));
  const existingUids = new Set(existingSnap.docs.map(d => d.id));

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  PLAN A: ACTIVATE PENDING APPLICANTS");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  // Load all applications
  const appsSnap = await db.collection("applications").get();
  const apps = appsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  // De-dup by email, keep most substantive
  const byEmail: Record<string, { id: string; [key: string]: unknown }> = {};
  for (const app of apps) {
    const email = ((app["email"] as string) ?? "").toLowerCase();
    if (!email) continue;
    const existing = byEmail[email];
    if (!existing) {
      byEmail[email] = app;
    } else {
      const existingLen = ((existing["whatToBuild"] as string) ?? "").length + ((existing["whyBuffaloProjects"] as string) ?? "").length;
      const newLen = ((app["whatToBuild"] as string) ?? "").length + ((app["whyBuffaloProjects"] as string) ?? "").length;
      if (newLen > existingLen) byEmail[email] = app;
    }
  }

  // Filter: real applicants, not test data, not already a builder
  const realApplicants = Object.values(byEmail).filter(app => {
    const email = ((app["email"] as string) ?? "").toLowerCase();
    const wtb = (app["whatToBuild"] as string) ?? "";
    const why = (app["whyBuffaloProjects"] as string) ?? "";
    // Skip test entries
    if (wtb.length <= 5 && why.length <= 5) return false;
    // Skip if already a builder
    if (existingEmails.has(email)) return false;
    // Skip Jacob's test apps
    if (email.includes("jwrhineh") || email.includes("rhinehart514")) return false;
    return true;
  });

  console.log(`Found ${realApplicants.length} real applicants to activate\n`);

  for (const app of realApplicants) {
    const name = (app["name"] as string) ?? "Unknown";
    const email = (app["email"] as string) ?? "";
    const track = (app["track"] as string) ?? "builder";
    const school = app["school"] as string | undefined;
    const whatToBuild = (app["whatToBuild"] as string) ?? "";

    try {
      // Try to find existing Firebase Auth user by email
      let uid: string;
      try {
        const userRecord = await auth.getUserByEmail(email);
        uid = userRecord.uid;
        console.log(`  Found existing auth user for ${email}: ${uid}`);
      } catch {
        // Create new Firebase Auth user
        const userRecord = await auth.createUser({
          email,
          displayName: name,
        });
        uid = userRecord.uid;
        console.log(`  Created new auth user for ${email}: ${uid}`);
      }

      if (existingUids.has(uid)) {
        console.log(`  ⏭️  ${name} (${email}) — already a builder, skipping`);
        continue;
      }

      const handle = await ensureHandleUnique(db, makeHandle(name));

      // Create builder doc
      const builderData = {
        name,
        handle,
        email,
        track: track === "operator" ? "operator" : "builder",
        role: "builder",
        mode: "cohort",
        cohort: "spring-2026",
        currentWeek: 1,
        tags: [] as string[],
        projectTitle: whatToBuild.length > 5 ? whatToBuild.slice(0, 100) : "",
        projectDescription: whatToBuild,
        profilePublic: false,
        privacy: "private",
        createdAt: FieldValue.serverTimestamp(),
        lastActiveAt: FieldValue.serverTimestamp(),
      };

      // Add school/bio context if available
      if (school) {
        (builderData as Record<string, unknown>)["bio"] = `${school}`;
      }

      await db.collection("builders").doc(uid).set(builderData);
      existingUids.add(uid);
      existingEmails.add(email.toLowerCase());

      // Mark ALL their applications as accepted
      const allAppsForEmail = apps.filter(a =>
        ((a["email"] as string) ?? "").toLowerCase() === email.toLowerCase()
      );
      for (const a of allAppsForEmail) {
        await db.collection("applications").doc(a.id).update({
          status: "accepted",
          reviewedBy: "migration-script",
          reviewedAt: FieldValue.serverTimestamp(),
        });
      }

      console.log(`  ✅ ${name} (@${handle}) — activated as ${track} in spring-2026 cohort`);
      results.push({ name, email, action: "APPLICANT → BUILDER", handle, uid });

    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`  ❌ ${name} (${email}) — ERROR: ${msg}`);
      errors.push({ name, email, error: msg });
    }
  }

  // ══════════════════════════════════════════════════════════════════
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  PLAN B: MIGRATE LEGACY USERS");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  // Load legacy users
  const usersSnap = await db.collection("users").get();
  const legacyUsers = usersSnap.docs.map(d => ({ uid: d.id, ...d.data() }));

  // Load workspaces for linking
  const wsSnap = await db.collection("workspaces").get();
  const workspaces = wsSnap.docs.map(d => ({ code: d.id, ...d.data() }));

  // Skip test accounts and accounts already migrated
  const skipEmails = new Set(["test@buffaloprojects.com"]);

  for (const user of legacyUsers) {
    const uid = user.uid;
    const email = ((user["email"] as string) ?? "").toLowerCase();
    const displayName = (user["displayName"] as string) ??
      `${(user["firstName"] as string) ?? ""} ${(user["lastName"] as string) ?? ""}`.trim();
    const firstName = (user["firstName"] as string) ?? "";

    if (!email || skipEmails.has(email)) {
      console.log(`  ⏭️  Skipping ${email || uid} (test/no-email)`);
      continue;
    }

    if (existingUids.has(uid) || existingEmails.has(email)) {
      console.log(`  ⏭️  ${displayName} (${email}) — already a builder, skipping`);
      continue;
    }

    // Check if they have a UID but no email — skip ghosts
    if (!displayName && !firstName) {
      console.log(`  ⏭️  UID ${uid} — no name or email, skipping ghost record`);
      continue;
    }

    try {
      // Find their workspaces
      const userWorkspaces = workspaces.filter(w =>
        (w["ownerId"] as string) === uid || (w["userId"] as string) === uid
      );

      // Pick the best workspace (non-test, most advanced stage)
      const stageOrder: Record<string, number> = {
        scaling: 6, launching: 5, testing: 4, building: 3, planning: 2, research: 1, idea: 0,
      };
      const realWorkspaces = userWorkspaces.filter(w => {
        const name = (w["projectName"] as string) ?? "";
        return name !== "test" && name.length > 3;
      });
      realWorkspaces.sort((a, b) => {
        return (stageOrder[(b["stage"] as string) ?? "idea"] ?? 0) - (stageOrder[(a["stage"] as string) ?? "idea"] ?? 0);
      });

      const bestWorkspace = realWorkspaces[0];

      const handle = await ensureHandleUnique(db, makeHandle(displayName || firstName));

      // Create builder doc
      const builderData: Record<string, unknown> = {
        name: displayName || firstName,
        handle,
        email,
        track: "builder",
        role: "builder",
        mode: "cohort",
        cohort: "spring-2026",
        currentWeek: 1,
        tags: [],
        projectTitle: bestWorkspace ? ((bestWorkspace["projectName"] as string) ?? "") : "",
        projectDescription: bestWorkspace ? ((bestWorkspace["description"] as string) ?? "") : "",
        profilePublic: false,
        privacy: "private",
        createdAt: FieldValue.serverTimestamp(),
        lastActiveAt: FieldValue.serverTimestamp(),
      };

      // Copy bio from legacy user if exists
      if (user["bio"]) {
        builderData["bio"] = user["bio"];
      }
      if (user["socialLinks"]) {
        builderData["socialLinks"] = user["socialLinks"];
      }

      // Link best workspace
      if (bestWorkspace) {
        builderData["workspaceCode"] = bestWorkspace.code;
        if (bestWorkspace["projectUrl"]) {
          builderData["projectUrl"] = bestWorkspace["projectUrl"];
        }
      }

      await db.collection("builders").doc(uid).set(builderData);
      existingUids.add(uid);
      existingEmails.add(email);

      // Create project subcollection entries from their workspaces
      for (let i = 0; i < realWorkspaces.length; i++) {
        const ws = realWorkspaces[i]!;
        const projectName = (ws["projectName"] as string) ?? "Untitled Project";
        const projectDesc = (ws["description"] as string) ?? "";

        await db.collection("builders").doc(uid).collection("projects").add({
          builderId: uid,
          title: projectName,
          description: projectDesc,
          privacy: "private",
          workspaceCode: ws.code,
          projectUrl: (ws["projectUrl"] as string) ?? "",
          githubRepoUrl: "",
          order: i,
          createdAt: FieldValue.serverTimestamp(),
          lastActiveAt: FieldValue.serverTimestamp(),
        });
      }

      const wsCount = realWorkspaces.length;
      console.log(`  ✅ ${displayName} (@${handle}) — migrated with ${wsCount} project(s) → spring-2026 cohort`);
      results.push({ name: displayName, email, action: `LEGACY → BUILDER (${wsCount} projects)`, handle, uid });

    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`  ❌ ${displayName} (${email}) — ERROR: ${msg}`);
      errors.push({ name: displayName, email, error: msg });
    }
  }

  // ══════════════════════════════════════════════════════════════════
  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  MIGRATION COMPLETE — SUMMARY");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

  console.log(`✅ Successfully activated: ${results.length}`);
  console.log(`❌ Errors: ${errors.length}\n`);

  if (results.length > 0) {
    console.log("Activated builders:");
    for (const r of results) {
      console.log(`  ${r.action} | ${r.name} (@${r.handle}) | ${r.email}`);
    }
  }

  if (errors.length > 0) {
    console.log("\nErrors:");
    for (const e of errors) {
      console.log(`  ${e.name} (${e.email}): ${e.error}`);
    }
  }

  // Final count
  const finalSnap = await db.collection("builders").get();
  console.log(`\n📊 Total builders in database: ${finalSnap.size}`);
}

main().catch(console.error);
