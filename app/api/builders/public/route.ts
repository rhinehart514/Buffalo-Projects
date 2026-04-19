import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { listPublicBuilders } from "@/services/acceleratorService";

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const builders = await listPublicBuilders();
    const publicBuilders = builders.map((b) => ({
      handle: b.handle,
      name: b.name,
      oneLiner: b.oneLiner ?? null,
      track: b.track,
      tags: b.tags,
      avatarUrl: b.avatarUrl ?? null,
      mode: b.mode,
    }));

    return NextResponse.json({
      builders: publicBuilders,
      count: publicBuilders.length,
    });
  } catch (err) {
    console.error("Error fetching public builders:", err);
    return NextResponse.json(
      { error: "Failed to fetch builders" },
      { status: 500 },
    );
  }
}
