import { NextResponse } from "next/server";

import { resolvePrivacy } from "@/lib/privacy";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import type { Builder } from "@/types/accelerator";
import { logger } from "@/utils/logger";

/**
 * POST /api/builders/batch
 * Fetch multiple builders by their UIDs (for displaying collaborators, etc.)
 * Returns only public-safe fields (no tokens, email, etc.)
 */
export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as { uids?: string[] };
    const uids = body.uids;

    if (!Array.isArray(uids) || uids.length === 0) {
      return NextResponse.json(
        { error: "uids array is required" },
        { status: 400 },
      );
    }

    // Limit batch size to prevent abuse
    if (uids.length > 50) {
      return NextResponse.json(
        { error: "Maximum 50 UIDs per request" },
        { status: 400 },
      );
    }

    // Fetch builders in parallel
    const docs = await Promise.all(
      uids.map((uid) => adminDb.collection("builders").doc(uid).get()),
    );

    const builders: Record<
      string,
      {
        uid: string;
        name: string;
        handle: string;
        avatarUrl: string | null;
        oneLiner: string | null;
      }
    > = {};

    for (const doc of docs) {
      if (doc.exists) {
        const data = doc.data() as Builder;
        const privacy = resolvePrivacy(
          data.privacy,
          (data as unknown as { profilePublic?: boolean }).profilePublic,
        );
        if (privacy !== "public") {
          continue;
        }
        builders[doc.id] = {
          uid: doc.id,
          name: data.name,
          handle: data.handle,
          avatarUrl: data.avatarUrl ?? null,
          oneLiner: data.oneLiner ?? null,
        };
      }
    }

    return NextResponse.json({ builders });
  } catch (err) {
    logger.error("Error fetching builders batch:", err);
    return NextResponse.json(
      { error: "Failed to fetch builders" },
      { status: 500 },
    );
  }
}
