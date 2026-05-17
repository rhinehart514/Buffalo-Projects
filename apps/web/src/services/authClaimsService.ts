import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * Manages Firebase Auth custom claims per docs/specs/backend/02-auth-rbac.md.
 *
 * Claims are a hot-path optimization — they let `firestore.rules` and
 * client code check role membership without extra Firestore reads. The
 * source of truth remains Firestore (chapter.organizerUids,
 * organization.memberUids, etc). `roleAuth.ts` always re-verifies against
 * Firestore; claims only speed up the common paths.
 *
 * After calling any grant/revoke function the user must refresh their
 * Firebase ID token client-side (`user.getIdToken(true)`) before the new
 * claims take effect.
 */

export interface AuthClaims {
  admin?: boolean;
  organizerOf?: string[];
  podLeadOf?: string[];
  partnerUniversityOf?: string[];
  partnerEmployerOf?: string[];
  sponsorOf?: string[];
  chapterId?: string;
  alumniOf?: string[];
}

const ADMIN_EMAILS = (process.env["ADMIN_EMAILS"] ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

async function writeClaims(uid: string, claims: AuthClaims): Promise<void> {
  await adminAuth.setCustomUserClaims(uid, claims as Record<string, unknown>);
}

/**
 * Recompute all claims for a user from Firestore and write them.
 * Idempotent. Safe to call any number of times.
 */
export async function refreshClaims(uid: string): Promise<AuthClaims> {
  const [userRecord, builderDoc, orgsSnap, chaptersSnap, podsSnap] =
    await Promise.all([
      adminAuth.getUser(uid).catch(() => null),
      adminDb.collection("builders").doc(uid).get(),
      adminDb
        .collection("organizations")
        .where("memberUids", "array-contains", uid)
        .get(),
      adminDb
        .collection("chapters")
        .where("organizerUids", "array-contains", uid)
        .get(),
      adminDb.collectionGroup("pods").where("leadId", "==", uid).get(),
    ]);

  const builder = builderDoc.data() ?? {};
  const email = (userRecord?.email ?? "").toLowerCase();

  const claims: AuthClaims = {};

  // Admin
  if (builder["role"] === "admin" || (email && ADMIN_EMAILS.includes(email))) {
    claims.admin = true;
  }

  // Organizer
  const organizerOf = chaptersSnap.docs.map((d) => d.id);
  if (organizerOf.length) {
    claims.organizerOf = organizerOf;
  }

  // Pod lead — collection group results include full path `cohorts/{c}/pods/{p}`
  const podLeadOf = podsSnap.docs.map((d) => d.id);
  if (podLeadOf.length) {
    claims.podLeadOf = podLeadOf;
  }

  // Partner memberships, split by org type
  const universityOrgs: string[] = [];
  const employerOrgs: string[] = [];
  for (const orgDoc of orgsSnap.docs) {
    const data = orgDoc.data();
    if (data["type"] === "university") {
      universityOrgs.push(orgDoc.id);
    } else if (data["type"] === "employer") {
      employerOrgs.push(orgDoc.id);
    }
  }
  if (universityOrgs.length) {
    claims.partnerUniversityOf = universityOrgs;
  }
  if (employerOrgs.length) {
    claims.partnerEmployerOf = employerOrgs;
  }

  // Home chapter for the builder
  if (builder["chapterId"]) {
    claims.chapterId = builder["chapterId"] as string;
  }

  // Alumni list (denormalized from builder doc)
  if (Array.isArray(builder["alumniOf"]) && builder["alumniOf"].length) {
    claims.alumniOf = builder["alumniOf"] as string[];
  }

  await writeClaims(uid, claims);
  return claims;
}

export async function grantOrganizerRole(
  uid: string,
  chapterId: string,
): Promise<AuthClaims> {
  const ref = adminDb.collection("chapters").doc(chapterId);
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new Error(`chapter ${chapterId} not found`);
    }
    const uids = (snap.data()?.["organizerUids"] ?? []) as string[];
    if (!uids.includes(uid)) {
      tx.update(ref, { organizerUids: [...uids, uid] });
    }
  });
  return refreshClaims(uid);
}

export async function revokeOrganizerRole(
  uid: string,
  chapterId: string,
): Promise<AuthClaims> {
  const ref = adminDb.collection("chapters").doc(chapterId);
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return;
    }
    const uids = (snap.data()?.["organizerUids"] ?? []) as string[];
    const next = uids.filter((u) => u !== uid);
    if (next.length !== uids.length) {
      tx.update(ref, { organizerUids: next });
    }
  });
  return refreshClaims(uid);
}

export async function grantPartnerRole(
  uid: string,
  organizationId: string,
): Promise<AuthClaims> {
  const ref = adminDb.collection("organizations").doc(organizationId);
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new Error(`organization ${organizationId} not found`);
    }
    const uids = (snap.data()?.["memberUids"] ?? []) as string[];
    if (!uids.includes(uid)) {
      tx.update(ref, { memberUids: [...uids, uid] });
    }
  });
  return refreshClaims(uid);
}

export async function revokePartnerRole(
  uid: string,
  organizationId: string,
): Promise<AuthClaims> {
  const ref = adminDb.collection("organizations").doc(organizationId);
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return;
    }
    const uids = (snap.data()?.["memberUids"] ?? []) as string[];
    const next = uids.filter((u) => u !== uid);
    if (next.length !== uids.length) {
      tx.update(ref, { memberUids: next });
    }
  });
  return refreshClaims(uid);
}

export async function grantAdminRole(uid: string): Promise<AuthClaims> {
  await adminDb
    .collection("builders")
    .doc(uid)
    .set({ role: "admin" }, { merge: true });
  return refreshClaims(uid);
}

export async function revokeAdminRole(uid: string): Promise<AuthClaims> {
  const ref = adminDb.collection("builders").doc(uid);
  const snap = await ref.get();
  if (snap.exists && snap.data()?.["role"] === "admin") {
    await ref.update({ role: "builder" });
  }
  return refreshClaims(uid);
}

/**
 * Bulk claim refresh for a list of uids. Used by the nightly scheduler and
 * by migration scripts. Returns how many succeeded / failed.
 */
export async function refreshClaimsBatch(
  uids: string[],
): Promise<{ ok: number; failed: Array<{ uid: string; error: string }> }> {
  const failed: Array<{ uid: string; error: string }> = [];
  let ok = 0;
  for (const uid of uids) {
    try {
      await refreshClaims(uid);
      ok += 1;
    } catch (err) {
      failed.push({
        uid,
        error: err instanceof Error ? err.message : String(err),
      });
      logger.warn(`refreshClaims failed for ${uid}`, err);
    }
  }
  return { ok, failed };
}
