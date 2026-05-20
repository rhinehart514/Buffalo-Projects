import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { listFollowing } from "@/services/followService";
import { logger } from "@/utils/logger";

// GET — list of builders the signed-in user follows. Mentor view.
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const follows = await listFollowing(decoded.uid, 200);
    return NextResponse.json({ follows });
  } catch (err) {
    logger.error("follow.me failed", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
