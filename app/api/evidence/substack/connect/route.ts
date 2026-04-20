import crypto from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { parseRSS } from "@/lib/rssParse";
import { upsertEvidenceSource } from "@/services/evidenceSourceService";
import { logger } from "@/utils/logger";

const Body = z.object({ feedUrl: z.string().url() });

/**
 * POST /api/evidence/substack/connect
 * No OAuth — builder pastes RSS URL; we validate and register.
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Unauthorized", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  const raw: unknown = await request.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid body", code: "EVIDENCE_VALIDATION" },
      { status: 400 },
    );
  }
  const { feedUrl } = parsed.data;

  try {
    const res = await fetch(feedUrl, {
      headers: {
        "User-Agent": "BuffaloProjectsBot/1.0 (+https://buffaloprojects.com)",
      },
    });
    if (!res.ok) {
      return NextResponse.json(
        {
          error: `Feed fetch failed with ${res.status}`,
          code: "EVIDENCE_RSS_FETCH_FAILED",
        },
        { status: 400 },
      );
    }
    const xml = await res.text();
    const feed = parseRSS(xml);
    if (feed.items.length === 0) {
      return NextResponse.json(
        {
          error: "Feed is empty or not a valid RSS/Atom document",
          code: "EVIDENCE_RSS_EMPTY",
        },
        { status: 400 },
      );
    }

    const externalId = crypto
      .createHash("sha256")
      .update(feedUrl)
      .digest("hex")
      .slice(0, 24);

    await upsertEvidenceSource({
      builderId: decoded.uid,
      provider: "substack",
      externalId,
      externalHandle: feed.title ?? feedUrl,
      // Access token isn't a token here — we smuggle the feed URL.
      accessToken: feedUrl,
      status: "connected",
    });

    return NextResponse.json({
      source: {
        provider: "substack",
        externalHandle: feed.title,
        recentCount: feed.items.length,
      },
      recentPosts: feed.items.slice(0, 5).map((i) => ({
        title: i.title,
        link: i.link,
        pubDate: i.pubDate,
      })),
    });
  } catch (err) {
    logger.error("substack connect failed", err);
    return NextResponse.json(
      { error: "Failed to validate feed", code: "EVIDENCE_RSS_FETCH_FAILED" },
      { status: 500 },
    );
  }
}
