import { adminAuth, adminDb } from "@/services/firebaseAdmin";

/**
 * Verify Firebase ID token from Authorization header and check admin role.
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
    // Check admin role in Firestore users or builders collection
    const userDoc = await adminDb.collection("users").doc(decoded.uid).get();
    const data = userDoc.data();
    if (data?.["role"] === "admin") {
      return decoded;
    }
    // Also check builders collection
    const builderDoc = await adminDb.collection("builders").doc(decoded.uid).get();
    const builderData = builderDoc.data();
    if (builderData?.["role"] === "admin") {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}
