import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";
import {
  countCompletedVouchesForBuilder,
  listVouchesForBuilder,
} from "@/vouches/vouchService";

/**
 * Owner-facing list of the signed-in builder's vouches — pending and completed.
 * Scoped to the caller's own uid, so there's no builderId param to spoof.
 *
 * The full private list deliberately fails closed to []; the completed count
 * signals infrastructure failure so adapters never publish a false zero.
 */
export async function GET(request: Request) {
  const decoded = await selectBuilderIdentity(request, "session-or-key", {
    requireBuilder: true,
  });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  const countOnly = new URL(request.url).searchParams.get("view") === "count";

  try {
    if (countOnly) {
      const count = await countCompletedVouchesForBuilder(decoded.uid);
      return jsonResponse({ count });
    }
    const vouches = await listVouchesForBuilder(decoded.uid);
    return jsonResponse({ vouches });
  } catch (err) {
    logger.error("Error listing builder vouches:", err);
    if (countOnly) {
      return jsonResponse(
        { error: "Vouch count unavailable" },
        { status: 503 },
      );
    }
    // The private list is a fail-closed convenience projection; unlike the
    // count endpoint, its empty fallback is never published as a fact.
    return jsonResponse({ vouches: [] });
  }
}
