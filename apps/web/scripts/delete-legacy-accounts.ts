/**
 * Dry-run first, hard-delete only with an explicit confirmation phrase.
 *
 * Usage:
 *   pnpm --filter @buffalo/web firebase:legacy:delete
 *   pnpm --filter @buffalo/web firebase:legacy:delete -- --uid abc --uid def
 *   pnpm --filter @buffalo/web firebase:legacy:delete -- --execute --confirm DELETE_LEGACY_ACCOUNTS
 */
import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import {
  getFirestore,
  type CollectionReference,
  type DocumentReference,
  type Query,
} from "firebase-admin/firestore";
import { existsSync, readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const CONFIRM_PHRASE = "DELETE_LEGACY_ACCOUNTS";

const DEFAULT_LEGACY_UIDS = [
  "JQBvIUKk9GRp0uWMyeKJuqmbMAR2",
  "SmP4tCQVZUa5xtrGDPP17Hxyr4u2",
  "YjanVFVzJJd41bFpof6CdDgV3rf2",
  "dHDMY0e4I7ZJZaryQBGhCqm2YEi1",
  "eH9vnnXUcPf3aLW0aoPD17mzhS53",
  "hzLVJqh47gNNjP82qk8Ky2sh6zj1",
  "rNb2G9esNLf8UsXAAZQXxKCwm4k2",
];

const TOP_LEVEL_DOC_COLLECTIONS = [
  "users",
  "notificationPrefs",
  "builderSearchIndex",
];

const FIELD_LINKED_COLLECTIONS: Array<{
  collection: string;
  fields: string[];
}> = [
  { collection: "vouches", fields: ["builderId"] },
  { collection: "vouchTokens", fields: ["builderId"] },
  { collection: "workspaces", fields: ["ownerId", "userId"] },
  {
    collection: "project_invites",
    fields: ["ownerId", "inviterId", "inviteeId", "acceptedBy"],
  },
  // Retired telemetry collections stay here until a production
  // retention/export migration confirms that no records remain.
  { collection: "invite_events", fields: ["inviterId", "inviteeId"] },
  {
    collection: "notificationDeliveries",
    fields: ["userId", "builderId", "actorId"],
  },
  { collection: "scheduledNotifications", fields: ["userId", "builderId"] },
  { collection: "proof_clicks", fields: ["builderId"] },
  // Other retired product collections stay here until the same decision.
  { collection: "page_views", fields: ["builderId"] },
  { collection: "pageViews", fields: ["builderId"] },
  { collection: "contribution_requests", fields: ["builderId", "requesterId"] },
  { collection: "externalProjectRefs", fields: ["builderId"] },
  { collection: "rawWorkEvents", fields: ["builderId"] },
  { collection: "workEntries", fields: ["builderId"] },
  { collection: "milestones", fields: ["builderId"] },
  { collection: "projects", fields: ["builderId"] },
];

interface Args {
  execute: boolean;
  confirm?: string;
  uids: string[];
}

interface DeleteCandidate {
  ref: DocumentReference;
  reason: string;
}

function loadEnv() {
  const here = dirname(fileURLToPath(import.meta.url));
  const envPath = resolve(here, "../.env.local");
  if (!existsSync(envPath)) {
    return;
  }

  const envContent = readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex);
    let val = trimmed.slice(eqIndex + 1);
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] ??= val;
  }
}

function initAdmin() {
  loadEnv();

  delete process.env["FIRESTORE_EMULATOR_HOST"];
  delete process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  delete process.env["FIREBASE_AUTH_EMULATOR_URL"];

  if (getApps().length === 0) {
    const base64 = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
    if (!base64) {
      throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_BASE64");
    }
    const serviceAccount = JSON.parse(
      Buffer.from(base64, "base64").toString("utf-8"),
    ) as ServiceAccount;
    initializeApp({ credential: cert(serviceAccount) });
  }

  return { auth: getAuth(), db: getFirestore() };
}

function parseArgs(argv: string[]): Args {
  const uids: string[] = [];
  let execute = false;
  let confirm: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--execute") {
      execute = true;
      continue;
    }
    if (arg === "--confirm") {
      confirm = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg === "--uid") {
      const uid = argv[i + 1];
      if (uid) {
        uids.push(uid);
      }
      i += 1;
      continue;
    }
    if (arg === "--uids") {
      const raw = argv[i + 1];
      if (raw) {
        uids.push(...raw.split(",").map((uid) => uid.trim()));
      }
      i += 1;
      continue;
    }
  }

  return {
    execute,
    confirm,
    uids: [
      ...new Set(
        (uids.length > 0 ? uids : DEFAULT_LEGACY_UIDS).filter(Boolean),
      ),
    ],
  };
}

async function collectQueryDocs(query: Query): Promise<DocumentReference[]> {
  const snap = await query.get();
  return snap.docs.map((doc) => doc.ref);
}

async function collectTreeCount(ref: DocumentReference): Promise<number> {
  const [snap, subcollections] = await Promise.all([
    ref.get(),
    ref.listCollections(),
  ]);
  let count = snap.exists ? 1 : 0;

  for (const collection of subcollections) {
    const docs = await collection.listDocuments();
    for (const doc of docs) {
      count += await collectTreeCount(doc);
    }
  }

  return count;
}

async function deleteTree(ref: DocumentReference): Promise<number> {
  const subcollections = await ref.listCollections();
  let count = 0;

  for (const collection of subcollections) {
    const docs = await collection.listDocuments();
    for (const doc of docs) {
      count += await deleteTree(doc);
    }
  }

  const snap = await ref.get();
  if (snap.exists) {
    await ref.delete();
    count += 1;
  }

  return count;
}

async function collectHandleIndexDocs(
  db: FirebaseFirestore.Firestore,
  uid: string,
): Promise<DeleteCandidate[]> {
  const candidates: DeleteCandidate[] = [];
  const handles = new Set<string>();

  for (const collectionName of ["builders", "users"]) {
    const snap = await db.collection(collectionName).doc(uid).get();
    const data = snap.data() as Record<string, unknown> | undefined;
    const handle = data?.["handle"];
    if (typeof handle === "string" && handle.trim()) {
      handles.add(handle.trim());
    }
  }

  for (const handle of handles) {
    candidates.push({
      ref: db.collection("handleIndex").doc(handle),
      reason: `handleIndex/${handle}`,
    });
  }

  return candidates;
}

async function collectCandidates(
  db: FirebaseFirestore.Firestore,
  uid: string,
): Promise<DeleteCandidate[]> {
  const candidates: DeleteCandidate[] = [
    { ref: db.collection("builders").doc(uid), reason: "builder account tree" },
  ];

  for (const collectionName of TOP_LEVEL_DOC_COLLECTIONS) {
    candidates.push({
      ref: db.collection(collectionName).doc(uid),
      reason: `${collectionName}/${uid}`,
    });
  }

  candidates.push(...(await collectHandleIndexDocs(db, uid)));

  for (const { collection, fields } of FIELD_LINKED_COLLECTIONS) {
    for (const field of fields) {
      const refs = await collectQueryDocs(
        db.collection(collection).where(field, "==", uid),
      );
      for (const ref of refs) {
        candidates.push({ ref, reason: `${collection}.${field}` });
      }
    }
  }

  const byPath = new Map<string, DeleteCandidate>();
  for (const candidate of candidates) {
    byPath.set(candidate.ref.path, candidate);
  }
  return [...byPath.values()].sort((a, b) =>
    a.ref.path.localeCompare(b.ref.path),
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.uids.length === 0) {
    throw new Error("No UIDs supplied");
  }
  if (args.execute && args.confirm !== CONFIRM_PHRASE) {
    throw new Error(
      `Refusing to delete. Re-run with --confirm ${CONFIRM_PHRASE}`,
    );
  }

  const { auth, db } = initAdmin();
  const mode = args.execute ? "EXECUTE" : "DRY RUN";

  console.log(`Firebase legacy account cleanup: ${mode}`);
  console.log(`UIDs: ${args.uids.length}`);
  console.log("");

  let totalFirestoreDocs = 0;
  let totalAuthUsers = 0;

  for (const uid of args.uids) {
    const candidates = await collectCandidates(db, uid);
    const existingCandidates: Array<DeleteCandidate & { count: number }> = [];

    for (const candidate of candidates) {
      const count = await collectTreeCount(candidate.ref);
      if (count > 0) {
        existingCandidates.push({ ...candidate, count });
        totalFirestoreDocs += count;
      }
    }

    let authExists = false;
    try {
      await auth.getUser(uid);
      authExists = true;
      totalAuthUsers += 1;
    } catch {
      authExists = false;
    }

    console.log(`- ${uid}`);
    console.log(`  Auth user: ${authExists ? "yes" : "no"}`);
    console.log(
      `  Firestore docs: ${existingCandidates.reduce((sum, c) => sum + c.count, 0)}`,
    );
    for (const candidate of existingCandidates) {
      console.log(`    ${candidate.ref.path} (${candidate.count})`);
    }

    if (args.execute) {
      for (const candidate of existingCandidates) {
        await deleteTree(candidate.ref);
      }
      if (authExists) {
        await auth.deleteUser(uid);
      }
      console.log("  Deleted");
    }
  }

  console.log("");
  console.log(
    `Total Auth users ${args.execute ? "deleted" : "matched"}: ${totalAuthUsers}`,
  );
  console.log(
    `Total Firestore docs ${args.execute ? "deleted" : "matched"}: ${totalFirestoreDocs}`,
  );
  if (!args.execute) {
    console.log("");
    console.log(
      `Dry run only. To delete, re-run with --execute --confirm ${CONFIRM_PHRASE}`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
