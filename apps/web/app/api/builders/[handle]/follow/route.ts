import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder, getBuilderByHandle } from "@/services/acceleratorService";
import {
  countFollowers,
  createFollow,
  deleteFollow,
  isFollowing,
} from "@/services/followService";
import { logger } from "@/utils/logger";

// GET — current state (auth). Returns { isFollowing, count }.
export async function GET(
  request: Request,
  ctx: { params: Promise<{ handle: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { handle } = await ctx.params;
  try {
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const [following, count] = await Promise.all([
      isFollowing(decoded.uid, builder.uid),
      countFollowers(builder.uid),
    ]);
    return NextResponse.json({ isFollowing: following, count });
  } catch (err) {
    logger.error("follow.GET failed", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

// POST — follow (auth, idempotent).
export async function POST(
  request: Request,
  ctx: { params: Promise<{ handle: string }> },
) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { handle } = await ctx.params;
  try {
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (builder.uid === decoded.uid) {
      return NextResponse.json(
        { error: "Cannot follow yourself" },
        { status: 400 },
      );
    }
    const follower = await getBuilder(decoded.uid);
    const { follow, created } = await createFollow({
      followerUid: decoded.uid,
      followerHandle: follower?.handle ?? null,
      followerName: follower?.name ?? null,
      builderUid: builder.uid,
      builderHandle: builder.handle,
    });
    const count = await countFollowers(builder.uid);
    return NextResponse.json(
      { follow, created, isFollowing: true, count },
      { status: created ? 201 : 200 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed";
    logger.error("follow.POST failed", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE — unfollow (auth, idempotent).
export async function DELETE(
  request: Request,
  ctx: { params: Promise<{ handle: string }> },
) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { handle } = await ctx.params;
  try {
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const removed = await deleteFollow(decoded.uid, builder.uid);
    const count = await countFollowers(builder.uid);
    return NextResponse.json({ removed, isFollowing: false, count });
  } catch (err) {
    logger.error("follow.DELETE failed", err);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
