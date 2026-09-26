import { createHash, randomBytes } from "crypto";

import { NextResponse } from "next/server";

import { API_KEY_LIFETIME_MS } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * POST /api/builder/api-key
 * Generate (or regenerate) an API key for the authenticated builder.
 * Returns the plaintext key once — it is never stored.
 *
 * Auth: Firebase token only (must be logged in via web).
 */
export async function POST(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Verify builder exists
    const builderRef = adminDb.collection("builders").doc(decoded.uid);
    const snap = await builderRef.get();
    if (!snap.exists) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    // Generate key: bp_ + 32 hex chars
    const apiKey = `bp_${randomBytes(16).toString("hex")}`;
    const apiKeyHash = createHash("sha256").update(apiKey).digest("hex");
    const expiresAt = new Date(Date.now() + API_KEY_LIFETIME_MS).toISOString();

    // Store only the hash and a server-enforced lifetime. Legacy keys without
    // an expiry remain valid until rotated for a backwards-compatible rollout.
    await builderRef.update({ apiKeyHash, apiKeyExpiresAt: expiresAt });

    return NextResponse.json(
      { apiKey, expiresAt },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    logger.error("Error generating API key:", err);
    return NextResponse.json(
      { error: "Failed to generate API key" },
      { status: 500 },
    );
  }
}
