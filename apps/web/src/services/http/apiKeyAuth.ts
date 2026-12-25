import { createHash } from "crypto";

import { z } from "zod";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { adminDb } from "@/services/firebaseAdmin";
import { DAY_MS } from "@/time/duration";

/**
 * Identity returned by API key verification.
 * Compatible with the subset of DecodedIdToken that routes actually use.
 */
export interface ApiKeyIdentity {
  uid: string;
  email: string;
}

export const API_KEY_LIFETIME_MS = 365 * DAY_MS;

const storedEmail = z.string().catch("");

interface StoredBuilderAuthState {
  email?: unknown;
  status?: unknown;
  disabled?: unknown;
  apiKeyExpiresAt?: string | null;
}

function isApiKeyActive(expiresAt: string | null | undefined): boolean {
  if (expiresAt === undefined || expiresAt === null) {
    return false;
  }
  const expiryMs = Date.parse(expiresAt);
  return Number.isFinite(expiryMs) && expiryMs > Date.now();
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

  const apiKey = authHeader.slice(7);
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
    if (isBuilderAccountDisabled(data)) {
      return null;
    }
    if (!isApiKeyActive(data.apiKeyExpiresAt)) {
      return null;
    }

    return {
      uid: doc.id,
      email: storedEmail.parse(data.email),
    };
  } catch {
    return null;
  }
}
