import { createHash, randomBytes } from "crypto";

import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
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
  const decoded = await verifyAuth(request, { requireBuilder: true });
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

    // Store only the hash
    await builderRef.update({ apiKeyHash });

    return NextResponse.json(
      { apiKey },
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
