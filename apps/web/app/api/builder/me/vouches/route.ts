import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import {
  countCompletedVouchesForBuilder,
  listVouchesForBuilder,
} from "@/services/vouchService";
import { logger } from "@/utils/logger";

/**
 * Owner-facing list of the signed-in builder's vouches — pending and completed.
 * Scoped to the caller's own uid, so there's no builderId param to spoof.
 *
 * The full private list deliberately fails closed to []; the completed count
 * signals infrastructure failure so adapters never publish a false zero.
 */
export async function GET(request: Request) {
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const countOnly = new URL(request.url).searchParams.get("view") === "count";

  try {
    if (countOnly) {
      const count = await countCompletedVouchesForBuilder(decoded.uid);
      return NextResponse.json({ count });
    }
    const vouches = await listVouchesForBuilder(decoded.uid);
    return NextResponse.json({ vouches });
  } catch (err) {
    logger.error("Error listing builder vouches:", err);
    if (countOnly) {
      return NextResponse.json(
        { error: "Vouch count unavailable" },
        { status: 503 },
      );
    }
    // The private list is a fail-closed convenience projection; unlike the
    // count endpoint, its empty fallback is never published as a fact.
    return NextResponse.json({ vouches: [] });
  }
}
