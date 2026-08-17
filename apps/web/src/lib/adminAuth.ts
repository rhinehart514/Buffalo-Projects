import { adminAuth } from "@/services/firebaseAdmin";
import { systemLogger } from "@/services/systemLogger";

const ADMIN_EMAILS = (process.env["ADMIN_EMAILS"] ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/**
 * Verify Firebase ID token from Authorization header and check admin role.
 * Grants admin only from an auth-provider-controlled custom claim or the
 * server-owned ADMIN_EMAILS allowlist. Firestore profile fields are user
 * writable and must never be treated as authorization.
 * Returns the decoded token if valid admin, null otherwise.
 */
export async function verifyAdmin(request: Request) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = await adminAuth.verifyIdToken(token, true);

    // Check ADMIN_EMAILS env var first (fastest path)
    const email = (decoded.email ?? "").toLowerCase();
    if (email && ADMIN_EMAILS.includes(email)) {
      return decoded;
    }

    if (decoded["admin"] === true) {
      return decoded;
    }

    // Log unauthorized admin access attempt
    systemLogger.auth("warn", "Admin access denied", {
      uid: decoded.uid,
      email,
      url: request.url,
    });
    return null;
  } catch (_err) {
    return null;
  }
}
