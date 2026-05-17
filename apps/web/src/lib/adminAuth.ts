import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { systemLogger } from "@/services/systemLogger";

const ADMIN_EMAILS = (process.env["ADMIN_EMAILS"] ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

/**
 * Verify Firebase ID token from Authorization header and check admin role.
 * Grants admin if: email is in ADMIN_EMAILS env var, OR role === "admin"
 * in Firestore users/builders collection.
 * Returns the decoded token if valid admin, null otherwise.
 */
export async function verifyAdmin(request: Request) {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = await adminAuth.verifyIdToken(token);

    // Check ADMIN_EMAILS env var first (fastest path)
    const email = (decoded.email ?? "").toLowerCase();
    if (email && ADMIN_EMAILS.includes(email)) {
      return decoded;
    }

    // Check admin role in Firestore users or builders collection
    const userDoc = await adminDb.collection("users").doc(decoded.uid).get();
    const data = userDoc.data();
    if (data?.["role"] === "admin") {
      return decoded;
    }
    const builderDoc = await adminDb
      .collection("builders")
      .doc(decoded.uid)
      .get();
    const builderData = builderDoc.data();
    if (builderData?.["role"] === "admin") {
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
