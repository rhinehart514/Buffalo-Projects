import { NextResponse } from "next/server";

import { getBuilderByHandle } from "@/services/acceleratorService";
import { countFollowers } from "@/services/followService";
import { logger } from "@/utils/logger";

// GET — public follower count for a builder by handle.
export async function GET(
  _request: Request,
  ctx: { params: Promise<{ handle: string }> },
) {
  const { handle } = await ctx.params;
  try {
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const count = await countFollowers(builder.uid);
    return NextResponse.json(
      { count },
      { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } },
    );
  } catch (err) {
    logger.error("followers.count failed", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
