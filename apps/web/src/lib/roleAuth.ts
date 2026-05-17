import type { DecodedIdToken } from "firebase-admin/auth";

import { adminAuth, adminDb } from "@/services/firebaseAdmin";

/**
 * Role-based auth per docs/specs/backend/02-auth-rbac.md.
 *
 * Seven roles. Users may hold multiple. Authorization is always computed
 * fresh from Firestore on every request — custom claims (see
 * `authClaimsService.ts`) are an optimization hint, not the source of truth.
 * If the claim says "organizer of chapter X" we still verify against
 * `chapters/X.organizerUids` before granting access.
 *
 * Legacy `verifyRole(request, 'employer'|'university')` is preserved as a
 * shim over `requireRole('partner-employer'|'partner-university')`.
 */

export type RoleKey =
  | "builder"
  | "pod-lead"
  | "organizer"
  | "partner-university"
  | "partner-employer"
  | "sponsor"
  | "admin";

export interface RoleScope {
  chapterId?: string;
  cohortId?: string;
  podId?: string;
  organizationId?: string;
  builderId?: string;
}

const ADMIN_EMAILS = splitEnv(process.env["ADMIN_EMAILS"]);
const EMPLOYER_EMAILS = splitEnv(process.env["EMPLOYER_EMAILS"]);
const UNIVERSITY_EMAILS = splitEnv(process.env["UNIVERSITY_EMAILS"]);

function splitEnv(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function decodeBearer(
  request: Request,
): Promise<DecodedIdToken | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return null;
  }
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function requireAuth(
  request: Request,
): Promise<DecodedIdToken | null> {
  return decodeBearer(request);
}

export async function requireRole(
  request: Request,
  role: RoleKey,
  scope: RoleScope = {},
): Promise<DecodedIdToken | null> {
  const decoded = await decodeBearer(request);
  if (!decoded) {
    return null;
  }

  if (await isAdmin(decoded)) {
    return decoded;
  }

  switch (role) {
    case "admin":
      return null;
    case "builder":
      return checkBuilder(decoded, scope) ? decoded : null;
    case "organizer":
      return (await checkOrganizer(decoded, scope)) ? decoded : null;
    case "pod-lead":
      return (await checkPodLead(decoded, scope)) ? decoded : null;
    case "partner-university":
      return (await checkPartner(decoded, scope, "university"))
        ? decoded
        : null;
    case "partner-employer":
      return (await checkPartner(decoded, scope, "employer")) ? decoded : null;
    case "sponsor":
      return (await checkSponsor(decoded, scope)) ? decoded : null;
    default: {
      const _exhaustive: never = role;
      void _exhaustive;
      return null;
    }
  }
}

async function isAdmin(decoded: DecodedIdToken): Promise<boolean> {
  const email = (decoded.email ?? "").toLowerCase();
  if (email && ADMIN_EMAILS.includes(email)) {
    return true;
  }
  if (decoded["admin"] === true) {
    return true;
  }
  const builderDoc = await adminDb
    .collection("builders")
    .doc(decoded.uid)
    .get();
  return (builderDoc.data() ?? {})["role"] === "admin";
}

function checkBuilder(decoded: DecodedIdToken, scope: RoleScope): boolean {
  if (!scope.builderId) {
    return true;
  }
  return decoded.uid === scope.builderId;
}

async function checkOrganizer(
  decoded: DecodedIdToken,
  scope: RoleScope,
): Promise<boolean> {
  if (!scope.chapterId) {
    return false;
  }
  const chapterDoc = await adminDb
    .collection("chapters")
    .doc(scope.chapterId)
    .get();
  const organizerUids = (chapterDoc.data()?.["organizerUids"] ??
    []) as string[];
  return organizerUids.includes(decoded.uid);
}

async function checkPodLead(
  decoded: DecodedIdToken,
  scope: RoleScope,
): Promise<boolean> {
  if (!scope.podId || !scope.cohortId) {
    return false;
  }
  const podDoc = await adminDb
    .collection("cohorts")
    .doc(scope.cohortId)
    .collection("pods")
    .doc(scope.podId)
    .get();
  const data = podDoc.data();
  if (!data) {
    return false;
  }
  if (data["leadId"] === decoded.uid) {
    return true;
  }
  // Organizer of the cohort's chapter also passes.
  const cohortDoc = await adminDb
    .collection("cohorts")
    .doc(scope.cohortId)
    .get();
  const chapterId = cohortDoc.data()?.["chapterId"] as string | undefined;
  if (!chapterId) {
    return false;
  }
  return checkOrganizer(decoded, { chapterId });
}

async function checkPartner(
  decoded: DecodedIdToken,
  scope: RoleScope,
  type: "employer" | "university",
): Promise<boolean> {
  const email = (decoded.email ?? "").toLowerCase();
  const envList = type === "employer" ? EMPLOYER_EMAILS : UNIVERSITY_EMAILS;
  if (email && envList.includes(email)) {
    return true;
  }

  if (scope.organizationId) {
    const orgDoc = await adminDb
      .collection("organizations")
      .doc(scope.organizationId)
      .get();
    const data = orgDoc.data();
    if (!data) {
      return false;
    }
    if (data["type"] !== type) {
      return false;
    }
    const memberUids = (data["memberUids"] ?? []) as string[];
    return memberUids.includes(decoded.uid);
  }

  const orgsSnap = await adminDb
    .collection("organizations")
    .where("memberUids", "array-contains", decoded.uid)
    .get();
  return orgsSnap.docs.some((d) => (d.data()["type"] ?? "") === type);
}

async function checkSponsor(
  decoded: DecodedIdToken,
  scope: RoleScope,
): Promise<boolean> {
  if (!scope.chapterId) {
    return false;
  }
  // Organizer of the chapter always passes.
  if (await checkOrganizer(decoded, scope)) {
    return true;
  }
  const email = (decoded.email ?? "").toLowerCase();
  if (!email) {
    return false;
  }
  const sponsorsSnap = await adminDb
    .collection("chapters")
    .doc(scope.chapterId)
    .collection("sponsors")
    .where("contactEmail", "==", email)
    .where("stage", "==", "paid")
    .limit(1)
    .get();
  return !sponsorsSnap.empty;
}

/**
 * @deprecated Use requireRole('partner-employer'|'partner-university') directly.
 * Kept for backward compatibility with routes not yet migrated.
 */
export async function verifyRole(
  request: Request,
  role: "employer" | "university",
): Promise<DecodedIdToken | null> {
  const mapped: RoleKey =
    role === "employer" ? "partner-employer" : "partner-university";
  return requireRole(request, mapped);
}
