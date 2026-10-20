import { NextResponse } from "next/server";

import { listPublicBuilderDirectory } from "@/composition/publicBuilderDirectory";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { logger } from "@/utils/logger";

function unavailableResponse() {
  return NextResponse.json(
    { error: "Public builder directory is temporarily unavailable" },
    {
      status: 503,
      headers: {
        "Cache-Control": "private, no-store",
        "Retry-After": "30",
      },
    },
  );
}

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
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

    return NextResponse.json({
      builders: publicBuilders,
      count: publicBuilders.length,
    });
  } catch (err) {
    logger.error("Error fetching public builders:", err);
    return unavailableResponse();
  }
}
