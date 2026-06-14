import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import {
  addFeed,
  listFeeds,
  removeFeed,
  validateFeedUrl,
} from "@/services/rssService";
import { logger } from "@/utils/logger";

/**
 * GET /api/builder/sources/rss
 * List the authenticated builder's RSS/Atom feeds.
 */
export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const feeds = await listFeeds(decoded.uid);
  return NextResponse.json({
    feeds: feeds.map((f) => ({
      id: f.id,
      feedUrl: f.feedUrl,
      title: f.title ?? null,
      createdAt: f.createdAt.toISOString(),
    })),
  });
}

/**
 * POST /api/builder/sources/rss  { feedUrl }
 * Add a feed. The URL is validated at the boundary; the add is idempotent on
 * the normalized URL. Posts from this feed arrive later as drafts (write-trust).
 */
export async function POST(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { feedUrl?: unknown };
  try {
    body = (await request.json()) as { feedUrl?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const feedUrl = validateFeedUrl(
    typeof body.feedUrl === "string" ? body.feedUrl : "",
  );
  if (!feedUrl) {
    return NextResponse.json(
      { error: "Enter a valid feed URL (http or https)." },
      { status: 400 },
    );
  }

  try {
    const result = await addFeed(decoded.uid, feedUrl);
    return NextResponse.json(
      {
        id: result.id,
        feedUrl,
        title: result.title ?? null,
        created: result.created,
      },
      { status: result.created ? 201 : 200 },
    );
  } catch (err) {
    logger.error("rss feed add failed", err);
    return NextResponse.json({ error: "Could not add feed" }, { status: 500 });
  }
}

/**
 * DELETE /api/builder/sources/rss?id=<feedId>
 * Remove a feed. Already-logged drafts are untouched.
 */
export async function DELETE(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing feed id" }, { status: 400 });
  }

  await removeFeed(decoded.uid, id);
  return NextResponse.json({ ok: true });
}
