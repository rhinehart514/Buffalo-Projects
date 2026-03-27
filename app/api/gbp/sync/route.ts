import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { decryptToken, encryptToken } from "@/lib/tokenEncryption";
import {
  getBuilderWithToken,
  updateBuilder,
} from "@/services/acceleratorService";
import { fetchGBPStats } from "@/services/gbpStatsService";
import { createWorkEntriesFromReviews } from "@/services/workEntryService";

/**
 * POST /api/gbp/sync
 * Re-syncs GBP stats for the authenticated builder.
 * Requires stored encrypted access + refresh tokens from prior OAuth.
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilderWithToken(decoded.uid);
  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  if (!builder.gbpAccessToken || !builder.gbpRefreshToken) {
    return NextResponse.json(
      {
        error: "not_connected",
        message: "No GBP tokens stored. Connect Google Business Profile first.",
      },
      { status: 400 },
    );
  }

  if (!builder.gbpLocationId) {
    return NextResponse.json(
      {
        error: "not_connected",
        message: "No GBP location found. Reconnect Google Business Profile.",
      },
      { status: 400 },
    );
  }

  let accessToken: string;
  let refreshToken: string;
  try {
    accessToken = decryptToken(builder.gbpAccessToken);
    refreshToken = decryptToken(builder.gbpRefreshToken);
  } catch (err) {
    console.error("Failed to decrypt GBP tokens:", err);
    return NextResponse.json(
      {
        error: "token_invalid",
        message: "Stored tokens could not be decrypted.",
      },
      { status: 500 },
    );
  }

  try {
    const { stats, newAccessToken } = await fetchGBPStats(
      accessToken,
      refreshToken,
      builder.gbpLocationId,
    );

    const updates: Record<string, unknown> = { gbpStats: stats };

    // If the token was refreshed, persist the new encrypted token
    if (newAccessToken) {
      updates["gbpAccessToken"] = encryptToken(newAccessToken);
    }

    await updateBuilder(decoded.uid, updates);

    // Auto-create work entries for new reviews (dedup by reviewId)
    if (stats.recentReviews?.length) {
      void createWorkEntriesFromReviews(decoded.uid, stats.recentReviews);
    }

    return NextResponse.json({ ok: true, syncedAt: stats.syncedAt });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    // Google token was revoked
    if (message.includes("401") || message.includes("invalid_grant")) {
      return NextResponse.json(
        {
          error: "token_revoked",
          message:
            "Google Business Profile token was revoked. Please reconnect.",
          reconnectUrl: "/api/gbp/connect",
        },
        { status: 401 },
      );
    }

    return NextResponse.json(
      { error: "sync_failed", message },
      { status: 500 },
    );
  }
}
