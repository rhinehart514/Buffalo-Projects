import { adminAuth, adminDb } from "@/services/firebaseAdmin";

/**
 * Role-based auth for new surfaces (W3/W4).
 *
 * Grants access based on either:
 *   - env allowlist (EMPLOYER_EMAILS, UNIVERSITY_EMAILS — comma-separated)
 *   - membership in an Organization of matching type (employer | university)
 *   - admin role (always allowed)
 *
 * Returns decoded token on success, null on failure. Callers convert null
 * to 401/403 responses.
 */

const EMPLOYER_EMAILS = splitEnv(process.env["EMPLOYER_EMAILS"]);
const UNIVERSITY_EMAILS = splitEnv(process.env["UNIVERSITY_EMAILS"]);
const ADMIN_EMAILS = splitEnv(process.env["ADMIN_EMAILS"]);

function splitEnv(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export type RoleKey = "employer" | "university";

async function decodeBearer(request: Request) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {return null;}
  const token = authHeader.slice(7);
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function verifyRole(request: Request, role: RoleKey) {
  const decoded = await decodeBearer(request);
  if (!decoded) {return null;}
  const email = (decoded.email ?? "").toLowerCase();

  if (email && ADMIN_EMAILS.includes(email)) {return decoded;}
  const allowlist = role === "employer" ? EMPLOYER_EMAILS : UNIVERSITY_EMAILS;
  if (email && allowlist.includes(email)) {return decoded;}

  // builder.role === admin also passes
  const builderDoc = await adminDb
    .collection("builders")
    .doc(decoded.uid)
    .get();
  if ((builderDoc.data() ?? {})["role"] === "admin") {return decoded;}

  // org membership of matching type
  const orgsSnap = await adminDb
    .collection("organizations")
    .where("memberUids", "array-contains", decoded.uid)
    .get();
  const matchingType = role; // "employer" | "university"
  const hasMatchingOrg = orgsSnap.docs.some(
    (d) => (d.data()["type"] ?? "") === matchingType,
  );
  if (hasMatchingOrg) {return decoded;}

  return null;
}
