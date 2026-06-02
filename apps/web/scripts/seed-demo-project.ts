/**
 * Seed ONE demo project into a builder's Firestore subcollection so a page can
 * be viewed. Schema mirrors projectService.createProject. Prints the project id
 * + /app URL. Delete with: tsx scripts/seed-demo-project.ts --delete <uid> <projectId>
 *
 * Usage: tsx scripts/seed-demo-project.ts <uid>
 */
import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { existsSync, readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

function loadEnv() {
  const here = dirname(fileURLToPath(import.meta.url));
  const envPath = resolve(here, "../.env.local");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i === -1) continue;
    const k = t.slice(0, i);
    let v = t.slice(i + 1);
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    process.env[k] ??= v;
  }
}

function initAdmin() {
  loadEnv();
  delete process.env["FIRESTORE_EMULATOR_HOST"];
  delete process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  if (getApps().length === 0) {
    const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
    if (!base64) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_BASE64");
    const sa = JSON.parse(
      Buffer.from(base64, "base64").toString("utf-8"),
    ) as ServiceAccount;
    initializeApp({ credential: cert(sa) });
  }
  return getFirestore();
}

async function main() {
  const args = process.argv.slice(2);
  const db = initAdmin();

  if (args[0] === "--delete") {
    const uid = args[1];
    const projectId = args[2];
    if (!uid || !projectId)
      throw new Error("Usage: --delete <uid> <projectId>");
    await db
      .collection("builders")
      .doc(uid)
      .collection("projects")
      .doc(projectId)
      .delete();
    console.log(`Deleted builders/${uid}/projects/${projectId}`);
    return;
  }

  const uid = args[0];
  if (!uid) throw new Error("Usage: tsx scripts/seed-demo-project.ts <uid>");

  const projectsRef = db.collection("builders").doc(uid).collection("projects");
  const order = (await projectsRef.count().get()).data().count;
  const ref = projectsRef.doc();
  const now = FieldValue.serverTimestamp();

  await ref.set({
    slug: null,
    title: "RideMatch (demo)",
    description:
      "A live matching engine that pairs riders heading the same way in under 200 ms. Built solo at HackBuffalo '26.",
    privacy: "private",
    stage: "launching",
    builderRole: null,
    category: null,
    primarySkills: ["typescript", "websockets", "redis"],
    currentAsk: null,
    proofStatements: [],
    skillEvidence: [],
    applicationAssets: {},
    projectUrl: "https://ridematch.live",
    githubRepoUrl: "https://github.com/jacob-rhinehart/ridematch",
    coverImageUrl: null,
    metricLabel: null,
    metricValue: null,
    evidenceBindings: {},
    openRoles: [],
    collaborators: [],
    order,
    createdAt: now,
    lastActiveAt: now,
  });

  console.log(`Created builders/${uid}/projects/${ref.id}`);
  console.log(`View at: http://localhost:3000/app/${ref.id}`);
  console.log(
    `Delete:  tsx scripts/seed-demo-project.ts --delete ${uid} ${ref.id}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
