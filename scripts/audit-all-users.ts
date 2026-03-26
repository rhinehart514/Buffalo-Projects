/**
 * BUFFALO PROJECTS — Full Database Audit
 * Reads all builders, applications, workspaces, and projects
 * to identify people who signed up but haven't been activated.
 *
 * Usage: npx tsx scripts/audit-all-users.ts
 */

import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

// Load env from .env.local manually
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
  // Strip quotes
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1);
  }
  if (!process.env[key]) process.env[key] = val;
}

function initAdmin() {
  if (getApps().length > 0) {
    return getFirestore();
  }

  const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (!base64) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is not set. Check .env.local");
  }

  // Don't connect to emulators
  delete process.env["FIRESTORE_EMULATOR_HOST"];
  delete process.env["FIREBASE_AUTH_EMULATOR_URL"];

  const serviceAccount = JSON.parse(
    Buffer.from(base64, "base64").toString("utf-8"),
  ) as ServiceAccount;

  initializeApp({ credential: cert(serviceAccount) });
  return getFirestore();
}

interface BuilderDoc {
  uid: string;
  name: string;
  handle: string;
  email: string;
  track: string;
  role: string;
  mode: string;
  podId?: string;
  cohort?: string;
  currentWeek?: number;
  tags: string[];
  seekingTypes?: string[];
  projectTitle?: string;
  projectDescription?: string;
  projectUrl?: string;
  githubUsername?: string;
  githubRepoUrl?: string;
  bio?: string;
  oneLiner?: string;
  privacy?: string;
  profilePublic?: boolean;
  avatarUrl?: string;
  socialLinks?: Record<string, string>;
  githubStats?: unknown;
  gbpStats?: unknown;
  gbpLocationId?: string;
  linkedinProfile?: unknown;
  createdAt: unknown;
  lastActiveAt: unknown;
}

interface ApplicationDoc {
  id: string;
  name: string;
  email: string;
  school?: string;
  buffaloConnection: string;
  track: string;
  whatToBuild: string;
  startupStatus?: string;
  whyBuffaloProjects: string;
  diagnostics: {
    hasIdea: boolean;
    hasTalkedToUsers: boolean;
    hasProduct: boolean;
    hasUsers: boolean;
  };
  heardAbout?: string;
  status: string;
  podId?: string;
  createdAt: unknown;
}

interface WorkspaceDoc {
  code: string;
  projectName?: string;
  description?: string;
  ownerId?: string;
  userId?: string;
  stage?: string;
  isPublic?: boolean;
  slug?: string;
  createdAt: unknown;
  lastModified?: unknown;
  bmcData?: Record<string, { items: string[] }>;
}

interface ProjectDoc {
  id: string;
  builderId: string;
  title: string;
  description: string;
  privacy: string;
  projectUrl?: string;
  githubRepoUrl?: string;
  order: number;
  createdAt: unknown;
  lastActiveAt: unknown;
}

function toDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val === "object" && "toDate" in val) {
    return (val as { toDate: () => Date }).toDate();
  }
  if (typeof val === "string") return new Date(val);
  return null;
}

function formatDate(val: unknown): string {
  const d = toDate(val);
  return d ? d.toISOString().split("T")[0]! : "unknown";
}

function daysSince(val: unknown): number {
  const d = toDate(val);
  if (!d) return 999;
  return Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
}

async function main() {
  const db = initAdmin();

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  BUFFALO PROJECTS — FULL DATABASE AUDIT");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  // ── 1. Read ALL builders ──────────────────────────────────────────
  const buildersSnap = await db.collection("builders").get();
  const builders: BuilderDoc[] = buildersSnap.docs.map((d) => ({
    uid: d.id,
    ...d.data(),
  })) as BuilderDoc[];

  console.log(`\n📊 BUILDERS: ${builders.length} total\n`);

  // ── 2. Read ALL applications ──────────────────────────────────────
  const appsSnap = await db.collection("applications").get();
  const applications: ApplicationDoc[] = appsSnap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  })) as ApplicationDoc[];

  console.log(`📊 APPLICATIONS: ${applications.length} total`);
  const pending = applications.filter((a) => a.status === "pending");
  const accepted = applications.filter((a) => a.status === "accepted");
  const rejected = applications.filter((a) => a.status === "rejected");
  console.log(`   Pending: ${pending.length} | Accepted: ${accepted.length} | Rejected: ${rejected.length}\n`);

  // ── 3. Read ALL workspaces ────────────────────────────────────────
  const workspacesSnap = await db.collection("workspaces").get();
  const workspaces: WorkspaceDoc[] = workspacesSnap.docs.map((d) => ({
    code: d.id,
    ...d.data(),
  })) as WorkspaceDoc[];

  console.log(`📊 WORKSPACES: ${workspaces.length} total\n`);

  // ── 4. Read ALL projects (subcollections per builder) ─────────────
  const allProjects: ProjectDoc[] = [];
  for (const builder of builders) {
    const projSnap = await db
      .collection("builders")
      .doc(builder.uid)
      .collection("projects")
      .get();
    for (const d of projSnap.docs) {
      allProjects.push({
        id: d.id,
        builderId: builder.uid,
        ...d.data(),
      } as ProjectDoc);
    }
  }
  console.log(`📊 PROJECTS (subcollection): ${allProjects.length} total\n`);

  // ── 5. Read ALL submissions/milestones ────────────────────────────
  const subsSnap = await db.collection("submissions").get();
  const submissions = subsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  console.log(`📊 MILESTONES/SUBMISSIONS: ${submissions.length} total\n`);

  // ── 6. Read ALL work entries per builder ──────────────────────────
  const workEntryCounts: Record<string, number> = {};
  for (const builder of builders) {
    const entrySnap = await db
      .collection("builders")
      .doc(builder.uid)
      .collection("workEntries")
      .get();
    workEntryCounts[builder.uid] = entrySnap.size;
  }

  // ── 7. Read ALL vouches ───────────────────────────────────────────
  const vouchesSnap = await db.collection("vouches").get();
  const vouches = vouchesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  console.log(`📊 VOUCHES: ${vouches.length} total\n`);

  // ── 8. Read legacy users collection ──────────────────────────────
  const usersSnap = await db.collection("users").get();
  console.log(`📊 LEGACY USERS: ${usersSnap.size} total\n`);

  // ══════════════════════════════════════════════════════════════════
  console.log("═══════════════════════════════════════════════════════");
  console.log("  DETAILED BUILDER PROFILES");
  console.log("═══════════════════════════════════════════════════════\n");

  // Sort builders by createdAt ascending (oldest first)
  builders.sort((a, b) => {
    const aD = toDate(a.createdAt)?.getTime() ?? 0;
    const bD = toDate(b.createdAt)?.getTime() ?? 0;
    return aD - bD;
  });

  for (const b of builders) {
    const projects = allProjects.filter((p) => p.builderId === b.uid);
    const builderSubmissions = submissions.filter(
      (s: Record<string, unknown>) => s["builderId"] === b.uid,
    );
    const builderVouches = vouches.filter(
      (v: Record<string, unknown>) => v["builderId"] === b.uid,
    );
    const workEntries = workEntryCounts[b.uid] ?? 0;
    const workspace = b.projectTitle
      ? workspaces.find(
          (w) => w.ownerId === b.uid || w.userId === b.uid,
        )
      : null;

    const daysOld = daysSince(b.createdAt);
    const lastActive = daysSince(b.lastActiveAt);

    // Determine engagement level
    let engagement = "🔴 GHOST";
    if (workEntries > 10 || projects.length > 1) engagement = "🟢 ACTIVE";
    else if (workEntries > 0 || projects.length > 0) engagement = "🟡 STARTED";
    else if (b.githubUsername || b.gbpLocationId) engagement = "🟠 CONNECTED";

    console.log(`┌─────────────────────────────────────────────────────`);
    console.log(`│ ${engagement}  ${b.name} (@${b.handle})`);
    console.log(`│ Email: ${b.email}`);
    console.log(`│ Track: ${b.track} | Mode: ${b.mode} | Role: ${b.role}`);
    console.log(`│ Created: ${formatDate(b.createdAt)} (${daysOld} days ago)`);
    console.log(`│ Last active: ${formatDate(b.lastActiveAt)} (${lastActive} days ago)`);
    console.log(`│ Privacy: ${b.privacy ?? (b.profilePublic ? "public" : "private")}`);
    if (b.cohort) console.log(`│ Cohort: ${b.cohort} | Week: ${b.currentWeek ?? "?"}`);
    if (b.podId) console.log(`│ Pod: ${b.podId}`);
    console.log(`│`);
    console.log(`│ Project: ${b.projectTitle || "(none)"}`);
    if (b.projectDescription) console.log(`│ Description: ${b.projectDescription.slice(0, 100)}...`);
    if (b.projectUrl) console.log(`│ URL: ${b.projectUrl}`);
    if (b.githubUsername) console.log(`│ GitHub: ${b.githubUsername}`);
    if (b.githubRepoUrl) console.log(`│ Repo: ${b.githubRepoUrl}`);
    if (b.gbpLocationId) console.log(`│ GBP: connected`);
    if (b.linkedinProfile) console.log(`│ LinkedIn: enriched`);
    if (b.oneLiner) console.log(`│ One-liner: ${b.oneLiner}`);
    if (b.bio) console.log(`│ Bio: ${b.bio.slice(0, 100)}...`);
    if (b.tags?.length) console.log(`│ Tags: ${b.tags.join(", ")}`);
    if (b.seekingTypes?.length) console.log(`│ Seeking: ${b.seekingTypes.join(", ")}`);
    console.log(`│`);
    console.log(`│ 📦 Projects: ${projects.length}`);
    for (const p of projects) {
      console.log(`│   • ${p.title} (${p.privacy}) ${p.projectUrl ? `→ ${p.projectUrl}` : ""}`);
    }
    console.log(`│ 📝 Work entries: ${workEntries}`);
    console.log(`│ 📋 Milestones: ${builderSubmissions.length}`);
    console.log(`│ 🤝 Vouches: ${builderVouches.length}`);
    if (workspace) console.log(`│ 📓 Workspace: ${workspace.code} (${workspace.stage ?? "?"})`);
    console.log(`└─────────────────────────────────────────────────────\n`);
  }

  // ══════════════════════════════════════════════════════════════════
  console.log("═══════════════════════════════════════════════════════");
  console.log("  APPLICATIONS NOT YET BUILDERS");
  console.log("═══════════════════════════════════════════════════════\n");

  const builderEmails = new Set(builders.map((b) => b.email.toLowerCase()));

  for (const app of applications) {
    const isBuilder = builderEmails.has(app.email.toLowerCase());
    if (isBuilder) continue; // Already a builder, skip

    console.log(`┌─────────────────────────────────────────────────────`);
    console.log(`│ Status: ${app.status.toUpperCase()} | ${app.name}`);
    console.log(`│ Email: ${app.email}`);
    console.log(`│ Track: ${app.track} | Connection: ${app.buffaloConnection}`);
    if (app.school) console.log(`│ School: ${app.school}`);
    console.log(`│ Applied: ${formatDate(app.createdAt)} (${daysSince(app.createdAt)} days ago)`);
    console.log(`│`);
    console.log(`│ What to build: ${app.whatToBuild}`);
    if (app.startupStatus) console.log(`│ Startup status: ${app.startupStatus}`);
    console.log(`│ Why Buffalo: ${app.whyBuffaloProjects}`);
    if (app.heardAbout) console.log(`│ Heard about: ${app.heardAbout}`);
    console.log(`│ Diagnostics: idea=${app.diagnostics?.hasIdea} talked=${app.diagnostics?.hasTalkedToUsers} product=${app.diagnostics?.hasProduct} users=${app.diagnostics?.hasUsers}`);
    console.log(`└─────────────────────────────────────────────────────\n`);
  }

  // ══════════════════════════════════════════════════════════════════
  console.log("═══════════════════════════════════════════════════════");
  console.log("  ORPHAN WORKSPACES (no linked builder)");
  console.log("═══════════════════════════════════════════════════════\n");

  const builderUids = new Set(builders.map((b) => b.uid));
  for (const ws of workspaces) {
    const ownerId = ws.ownerId ?? ws.userId;
    if (ownerId && builderUids.has(ownerId)) continue;

    console.log(`  ${ws.code}: "${ws.projectName ?? "(unnamed)"}" by ${ownerId ?? "unknown"} | stage: ${ws.stage ?? "?"} | created: ${formatDate(ws.createdAt)}`);
  }

  // ══════════════════════════════════════════════════════════════════
  console.log("\n═══════════════════════════════════════════════════════");
  console.log("  SUMMARY & RECOMMENDATIONS");
  console.log("═══════════════════════════════════════════════════════\n");

  const ghosts = builders.filter((b) => {
    const projects = allProjects.filter((p) => p.builderId === b.uid);
    const entries = workEntryCounts[b.uid] ?? 0;
    return projects.length === 0 && entries === 0;
  });
  const started = builders.filter((b) => {
    const projects = allProjects.filter((p) => p.builderId === b.uid);
    const entries = workEntryCounts[b.uid] ?? 0;
    return (projects.length > 0 || entries > 0) && entries <= 10;
  });
  const active = builders.filter((b) => {
    const entries = workEntryCounts[b.uid] ?? 0;
    const projects = allProjects.filter((p) => p.builderId === b.uid);
    return entries > 10 || projects.length > 1;
  });

  console.log(`  🟢 Active (>10 entries or >1 project): ${active.length}`);
  console.log(`  🟡 Started (some activity): ${started.length}`);
  console.log(`  🔴 Ghost (signed up, zero activity): ${ghosts.length}`);
  console.log(`  📋 Pending applications (not yet builders): ${pending.length}`);
  console.log(`  📓 Orphan workspaces: ${workspaces.filter((w) => {
    const ownerId = w.ownerId ?? w.userId;
    return !ownerId || !builderUids.has(ownerId);
  }).length}`);

  console.log(`\n  Ghost builders (need activation plans):`);
  for (const g of ghosts) {
    console.log(`    • ${g.name} (@${g.handle}) — ${g.email} — signed up ${formatDate(g.createdAt)}`);
  }
}

main().catch(console.error);
