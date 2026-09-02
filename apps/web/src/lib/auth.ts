import type { DecodedIdToken } from "firebase-admin/auth";

import {
  isBuilderAccountDeleting,
  isBuilderAccountDisabled,
} from "@/domain/builderStatus";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

/**
 * Verify Firebase ID token from Authorization header.
 * Returns the decoded token only while both Firebase Auth and any existing
 * Builder account remain enabled. A missing Builder is allowed so a newly
 * authenticated user can create their account; an unreadable Builder status
 * fails closed.
 */
export async function verifyAuth(
  request: Request,
  options: { requireBuilder?: boolean; allowDeleting?: boolean } = {},
): Promise<DecodedIdToken | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7);
  try {
    // checkRevoked: reject tokens whose refresh tokens were revoked or whose
    // Auth user was disabled (a suspended or soft-deleted builder) on their
    // next request, instead of letting an existing ID token live out its hour.
    const decoded = await adminAuth.verifyIdToken(token, true);
    const builder = await adminDb.collection("builders").doc(decoded.uid).get();
    if (options.requireBuilder && !builder.exists) {
      return null;
    }
    if (builder.exists) {
      const data = builder.data() ?? {};
      if (
        isBuilderAccountDisabled(data) &&
        !(options.allowDeleting && isBuilderAccountDeleting(data))
      ) {
        return null;
      }
    }
    return decoded;
  } catch (_err) {
    return null;
  }
}
