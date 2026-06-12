import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { listVouchesForBuilder } from "@/services/domainService";
import { logger } from "@/utils/logger";

/**
 * Owner-facing list of the signed-in builder's vouches — pending and completed.
 * Scoped to the caller's own uid, so there's no builderId param to spoof.
 *
 * `listVouchesForBuilder` is resilient by contract (returns [] on sparse data /
 * missing index), so this handler never 500s on an empty or partial record.
 */
export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const vouches = await listVouchesForBuilder(decoded.uid);
    return NextResponse.json({ vouches });
  } catch (err) {
    // Defense in depth — the service already swallows its own failures.
    logger.error("Error listing builder vouches:", err);
    return NextResponse.json({ vouches: [] });
  }
}
