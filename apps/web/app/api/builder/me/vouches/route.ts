import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";
import { listVouchesForBuilder } from "@/vouches/vouchService";

/**
 * Owner-facing list of the signed-in builder's vouches, pending and completed.
 * Scoped to the caller's own uid, so there's no builderId param to spoof.
 * The list fails closed to [] and is never published as a fact.
 */
export async function GET(request: Request) {
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const vouches = await listVouchesForBuilder(decoded.uid);
    return jsonResponse({ vouches });
  } catch (err) {
    logger.error("Error listing builder vouches:", err);
    return jsonResponse({ vouches: [] });
  }
}
