import type { DecodedIdToken } from "firebase-admin/auth";

import { adminAuth } from "@/services/firebaseAdmin";

/**
 * Verify Firebase ID token from Authorization header.
 * Returns the decoded token if valid, null otherwise.
 * Unlike verifyAdmin, this allows any authenticated user.
 */
export async function verifyAuth(
  request: Request,
): Promise<DecodedIdToken | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7);
  try {
    return await adminAuth.verifyIdToken(token);
  } catch (_err) {
    return null;
  }
}
