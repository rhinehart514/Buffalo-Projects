import { createHash } from "crypto";

import { adminDb } from "@/services/firebaseAdmin";

/**
 * Identity returned by API key verification.
 * Compatible with the subset of DecodedIdToken that routes actually use.
 */
export interface ApiKeyIdentity {
  uid: string;
  email: string;
}

interface StoredBuilderAuthState {
  email?: unknown;
  status?: unknown;
  disabled?: unknown;
}

function cannotAuthenticate(data: StoredBuilderAuthState): boolean {
  const status =
    typeof data.status === "string" ? data.status.toLowerCase() : "";
  return (
    data.disabled === true ||
    status === "suspended" ||
    status === "deleted" ||
    status === "disabled"
  );
}

/**
 * Verify a Buffalo Projects API key from the Authorization header.
 * Returns the builder's identity if valid, null otherwise.
 *
 * API keys are prefixed with "bp_" and stored as SHA-256 hashes in Firestore.
 * This is the external-integration counterpart to verifyAuth (Firebase tokens).
 */
export async function verifyApiKey(
  request: Request,
): Promise<ApiKeyIdentity | null> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer bp_")) {
    return null;
  }

  const apiKey = authHeader.slice(7); // strip "Bearer "
  const hash = createHash("sha256").update(apiKey).digest("hex");

  try {
    const snap = await adminDb
      .collection("builders")
      .where("apiKeyHash", "==", hash)
      .limit(1)
      .get();

    if (snap.empty) {
      return null;
    }

    const doc = snap.docs[0]!;
    const data = doc.data() as StoredBuilderAuthState;
    if (cannotAuthenticate(data)) {
      return null;
    }

    return {
      uid: doc.id,
      email: typeof data.email === "string" ? data.email : "",
    };
  } catch {
    return null;
  }
}
