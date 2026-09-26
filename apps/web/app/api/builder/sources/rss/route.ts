import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { listFeeds, removeFeed } from "@/services/rssService";

/**
 * GET /api/builder/sources/rss
 * List the authenticated builder's RSS/Atom feeds.
 */
export async function GET(request: Request) {
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const feeds = await listFeeds(decoded.uid);
  return NextResponse.json({
    feeds: feeds.map((f) => ({
      id: f.id,
      feedUrl: f.feedUrl,
      title: f.title ?? null,
      createdAt: f.createdAt?.toISOString() ?? null,
    })),
  });
}

/**
 * DELETE /api/builder/sources/rss?id=<feedId>
 * Remove a legacy saved feed. Historical work entries are untouched.
 */
export async function DELETE(request: Request) {
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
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
