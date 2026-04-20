/**
 * seed-auth-claims.mjs
 *
 * Seeds Firebase Auth custom claims for every uid that currently holds a
 * role in Firestore. See docs/specs/backend/02-auth-rbac.md §Custom claims.
 *
 * Sources of role truth:
 *   - admin:           builders.role == 'admin' or email in ADMIN_EMAILS env
 *   - organizer:       chapters/{id}.organizerUids
 *   - partner-*:       organizations/{id}.memberUids + organization.type
 *   - pod-lead:        cohorts/{c}/pods/{p}.leadId
 *   - chapterId hint:  builders/{uid}.chapterId
 *   - alumniOf hint:   builders/{uid}.alumniOf
 *
 * Idempotent. Skips uids whose computed claim blob equals the existing
 * claims on the Firebase Auth user.
 *
 * Usage:
 *   node scripts/seed-auth-claims.mjs [--dry-run] [--uid=<uid>]
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 env var.
 */

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const DRY_RUN = process.argv.includes("--dry-run");
const uidFlag = process.argv.find((a) => a.startsWith("--uid="));
const TARGET_UID = uidFlag ? uidFlag.slice("--uid=".length) : null;

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

function init() {
  if (getApps().length === 0) {
    const base64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
    if (!base64) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 env var is required");
    }
    const sa = JSON.parse(Buffer.from(base64, "base64").toString("utf-8"));
    initializeApp({ credential: cert(sa) });
  }
  return { auth: getAuth(), db: getFirestore() };
}

function shallowEq(a = {}, b = {}) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const av = a[k];
    const bv = b[k];
    if (Array.isArray(av) && Array.isArray(bv)) {
      if (av.length !== bv.length) return false;
      const as = [...av].sort();
      const bs = [...bv].sort();
      for (let i = 0; i < as.length; i++) if (as[i] !== bs[i]) return false;
    } else if (av !== bv) {
      return false;
    }
  }
  return true;
}

async function computeClaims(db, auth, uid) {
  const [userRecord, builderSnap, orgsSnap, chaptersSnap, podsSnap] =
    await Promise.all([
      auth.getUser(uid).catch(() => null),
      db.collection("builders").doc(uid).get(),
      db
        .collection("organizations")
        .where("memberUids", "array-contains", uid)
        .get(),
      db
        .collection("chapters")
        .where("organizerUids", "array-contains", uid)
        .get(),
      db.collectionGroup("pods").where("leadId", "==", uid).get(),
    ]);

  const builder = builderSnap.data() ?? {};
  const email = (userRecord?.email ?? "").toLowerCase();

  const claims = {};

  if (builder.role === "admin" || (email && ADMIN_EMAILS.includes(email))) {
    claims.admin = true;
  }

  const organizerOf = chaptersSnap.docs.map((d) => d.id);
  if (organizerOf.length) claims.organizerOf = organizerOf;

  const podLeadOf = podsSnap.docs.map((d) => d.id);
  if (podLeadOf.length) claims.podLeadOf = podLeadOf;

  const universityOrgs = [];
  const employerOrgs = [];
  for (const d of orgsSnap.docs) {
    const data = d.data();
    if (data.type === "university") universityOrgs.push(d.id);
    else if (data.type === "employer") employerOrgs.push(d.id);
  }
  if (universityOrgs.length) claims.partnerUniversityOf = universityOrgs;
  if (employerOrgs.length) claims.partnerEmployerOf = employerOrgs;

  if (typeof builder.chapterId === "string") claims.chapterId = builder.chapterId;
  if (Array.isArray(builder.alumniOf) && builder.alumniOf.length) {
    claims.alumniOf = builder.alumniOf;
  }

  return claims;
}

async function collectUids(db) {
  if (TARGET_UID) return new Set([TARGET_UID]);
  const uids = new Set();

  const buildersSnap = await db.collection("builders").get();
  for (const d of buildersSnap.docs) uids.add(d.id);

  const chaptersSnap = await db.collection("chapters").get();
  for (const d of chaptersSnap.docs) {
    for (const u of d.data().organizerUids ?? []) uids.add(u);
  }

  const orgsSnap = await db.collection("organizations").get();
  for (const d of orgsSnap.docs) {
    for (const u of d.data().memberUids ?? []) uids.add(u);
  }

  const podsSnap = await db.collectionGroup("pods").get();
  for (const d of podsSnap.docs) {
    if (d.data().leadId) uids.add(d.data().leadId);
  }

  return uids;
}

async function run() {
  const { auth, db } = init();
  const uids = await collectUids(db);

  console.log(`Candidates: ${uids.size}${DRY_RUN ? " (dry run)" : ""}`);

  let written = 0;
  let unchanged = 0;
  let missingAuth = 0;
  let errors = 0;

  for (const uid of uids) {
    try {
      const userRecord = await auth.getUser(uid).catch(() => null);
      if (!userRecord) {
        missingAuth++;
        continue;
      }
      const next = await computeClaims(db, auth, uid);
      const existing = userRecord.customClaims ?? {};
      if (shallowEq(next, existing)) {
        unchanged++;
        continue;
      }
      const preview = JSON.stringify(next);
      console.log(`  SET   ${uid} → ${preview}`);
      if (!DRY_RUN) await auth.setCustomUserClaims(uid, next);
      written++;
    } catch (err) {
      console.error(`  ERROR ${uid}:`, err?.message ?? err);
      errors++;
    }
  }

  console.log(
    `\nDone. written=${written} unchanged=${unchanged} missingAuth=${missingAuth} errors=${errors}${
      DRY_RUN ? " (dry run)" : ""
    }`,
  );
  if (errors > 0) process.exit(1);
}

run().catch((err) => {
  console.error("seed-auth-claims failed:", err);
  process.exit(1);
});
