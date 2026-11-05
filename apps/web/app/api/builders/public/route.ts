import { listPublicBuilderDirectory } from "@/composition/publicBuilderDirectory";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";

function unavailableResponse() {
  return jsonResponse(
    { error: "Public builder directory is temporarily unavailable" },
    {
      status: 503,
      headers: {
        "Cache-Control": CACHE_CONTROL.privateNoStore,
        "Retry-After": "30",
      },
    },
  );
}

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  try {
    // The composition owns the listing rule: public privacy, listed in the
    // directory, and at least one visible project or public work entry.
    const entries = await listPublicBuilderDirectory({ limit: 24 });
    const publicBuilders = entries.map((entry) => ({
      handle: entry.handle,
      name: entry.name,
      oneLiner: entry.oneLiner,
      track: entry.track,
      tags: entry.tags,
      avatarUrl: entry.avatarUrl,
      mode: entry.mode,
      projects: entry.projects,
      proofVisibility: entry.proofVisibility,
    }));

    return jsonResponse({
      builders: publicBuilders,
      count: publicBuilders.length,
    });
  } catch (err) {
    logger.error("Error fetching public builders:", err);
    return unavailableResponse();
  }
}
