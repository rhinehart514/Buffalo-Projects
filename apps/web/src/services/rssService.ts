// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// RSS / ATOM SERVICE
//
// A universal self-fill net (Phase 2 keep-alive): given a builder's stored feed
// URLs, fetch + parse RSS/Atom and turn each NEW post into a work entry. No
// OAuth — a plain public fetch covers Substack / Ghost / WordPress / Medium and
// any standard feed. Parsing is regex-based to match the idiom already used in
// `artifactParserService.ts` (no DOM dependency, light enough for a cron route).
//
// WRITE PATH: posts arrive as DRAFTS. The `"rss"` source maps to "draft" in
// `writeTrust.ts`, so every feed item lands private + agent-drafted for the
// owner to keep or discard. We never auto-publish a feed.
//
// IDEMPOTENT: each post is keyed on its guid (falling back to its link), so a
// re-poll of the same feed creates each post at most once.
//
// STORAGE: feed URLs live in a small subcollection at
//   builders/{uid}/rssFeeds/{feedId}
// alongside the GitHub/api-key source settings — read/managed by the owner-authed
// `/api/builder/sources/rss` route; polled by `/api/cron/rss-poll`.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createHash } from "crypto";

import { FieldValue } from "firebase-admin/firestore";

import { applyWriteTrust } from "@/lib/writeTrust";
import {
  fetchPublic,
  MAX_ARTIFACT_RESPONSE_BYTES,
  readResponseText,
} from "@/services/artifactParserService";
import { adminDb } from "@/services/firebaseAdmin";
import { createWorkEntryIdempotent } from "@/services/workEntryService";

const FETCH_TIMEOUT_MS = 8_000;
const USER_AGENT = "BuffaloProjectsBot/1.0 (+https://buffaloprojects.com)";
const MAX_ITEMS_PER_FEED = 20;

// ─── Stored feed shape ───────────────────────────────────────────────

export interface RssFeed {
  id: string;
  feedUrl: string;
  /** Optional label scraped from the feed's <title> on add. */
  title?: string;
  createdAt: Date;
}

function rssFeedsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("rssFeeds");
}

/** Deterministic feed doc id from the normalized URL — adding the same feed twice is a noop. */
function feedId(feedUrl: string): string {
  const hash = createHash("sha256")
    .update(normalizeFeedUrl(feedUrl))
    .digest("hex");
  return `rss_${hash.slice(0, 24)}`;
}

function normalizeFeedUrl(url: string): string {
  return url.trim().replace(/\/+$/, "").toLowerCase();
}

/**
 * Validate + normalize a feed URL at the boundary. Returns the canonical string
 * (trimmed, http(s) only) or null when it isn't a usable absolute URL.
 */
export function validateFeedUrl(input: string): string | null {
  const trimmed = (input ?? "").trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "http:" && u.protocol !== "https:") {
      return null;
    }
    return u.toString();
  } catch {
    return null;
  }
}

// ─── Feed CRUD ───────────────────────────────────────────────────────

export async function listFeeds(builderId: string): Promise<RssFeed[]> {
  const snap = await rssFeedsRef(builderId).orderBy("createdAt", "desc").get();
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const createdAt = data["createdAt"] as { toDate?: () => Date } | undefined;
    return {
      id: d.id,
      feedUrl: (data["feedUrl"] as string) ?? "",
      ...(data["title"] ? { title: data["title"] as string } : {}),
      createdAt: createdAt?.toDate?.() ?? new Date(),
    };
  });
}

/**
 * Add a feed for a builder. Idempotent on the normalized URL (deterministic id),
 * so re-adding the same feed returns the existing one instead of duplicating.
 * Reads the feed once to capture its <title> as a friendly label (best-effort).
 */
export async function addFeed(
  builderId: string,
  feedUrl: string,
): Promise<{ id: string; created: boolean; title?: string }> {
  const id = feedId(feedUrl);
  const ref = rssFeedsRef(builderId).doc(id);
  const existing = await ref.get();
  if (existing.exists) {
    const data = existing.data() as Record<string, unknown>;
    return {
      id,
      created: false,
      ...(data["title"] ? { title: data["title"] as string } : {}),
    };
  }

  // Best-effort title sniff — never blocks the add if the feed is slow/unreadable.
  let title: string | undefined;
  try {
    const xml = await fetchFeed(feedUrl);
    if (xml) {
      title = parseFeedTitle(xml);
    }
  } catch {
    // Ignore — the feed gets polled later regardless.
  }

  await ref.set({
    feedUrl,
    ...(title ? { title } : {}),
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id, created: true, ...(title ? { title } : {}) };
}

export async function removeFeed(builderId: string, id: string): Promise<void> {
  await rssFeedsRef(builderId).doc(id).delete();
}

// ─── Fetch + parse ───────────────────────────────────────────────────

export interface FeedPost {
  /** Stable id for the post — guid when present, else the link. */
  guid: string;
  title: string;
  link?: string;
  /** Publish date when parseable, else undefined (caller defaults to now). */
  publishedAt?: Date;
}

/** Fetch a feed's raw XML. Returns null on any non-OK / network / timeout. */
async function fetchFeed(feedUrl: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetchPublic(feedUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
      signal: controller.signal,
    });
    if (!res?.ok) {
      return null;
    }
    return await readResponseText(res, MAX_ARTIFACT_RESPONSE_BYTES);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_m, code: string) =>
      String.fromCodePoint(Number(code)),
    );
}

/** Read the text content of the first matching tag inside a block. */
function tagText(block: string, tag: string): string | undefined {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = re.exec(block);
  if (!m?.[1]) {
    return undefined;
  }
  const text = decodeEntities(m[1])
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text || undefined;
}

/** Atom <link href="…"> (or RSS <link>text</link>). */
function linkHref(block: string): string | undefined {
  // Atom: prefer rel="alternate", else the first href.
  const alt =
    /<link\b[^>]*\brel=["']alternate["'][^>]*\bhref=["']([^"']+)["']/i.exec(
      block,
    );
  if (alt?.[1]) {
    return decodeEntities(alt[1]);
  }
  const href = /<link\b[^>]*\bhref=["']([^"']+)["']/i.exec(block);
  if (href?.[1]) {
    return decodeEntities(href[1]);
  }
  return tagText(block, "link");
}

/** The feed's own title (channel/feed level), for a friendly label. */
export function parseFeedTitle(xml: string): string | undefined {
  // Strip items/entries first so we don't grab a post title.
  const channelOnly = xml.replace(/<(item|entry)\b[\s\S]*?<\/\1>/gi, "");
  return tagText(channelOnly, "title");
}

/**
 * Parse RSS (<item>) and Atom (<entry>) feeds into normalized posts. Faithful —
 * never invents a title/date; a missing date is left undefined for the caller to
 * default. Returns at most `MAX_ITEMS_PER_FEED` (newest-as-listed) posts.
 */
export function parseFeed(xml: string): FeedPost[] {
  const posts: FeedPost[] = [];
  const blockRe = /<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while (
    (match = blockRe.exec(xml)) !== null &&
    posts.length < MAX_ITEMS_PER_FEED
  ) {
    const block = match[2]!;
    const title = tagText(block, "title");
    const link = linkHref(block);
    const guidRaw =
      tagText(block, "guid") ?? tagText(block, "id") ?? link ?? undefined;
    if (!title || !guidRaw) {
      // No stable identity or no title — skip rather than fabricate one.
      continue;
    }
    const dateRaw =
      tagText(block, "pubDate") ??
      tagText(block, "published") ??
      tagText(block, "updated") ??
      tagText(block, "dc:date");
    let publishedAt: Date | undefined;
    if (dateRaw) {
      const parsed = new Date(dateRaw);
      if (!Number.isNaN(parsed.getTime())) {
        publishedAt = parsed;
      }
    }
    posts.push({
      guid: guidRaw,
      title: title.slice(0, 200),
      ...(link ? { link } : {}),
      ...(publishedAt ? { publishedAt } : {}),
    });
  }
  return posts;
}

// ─── Normalize → draft work entries ──────────────────────────────────

/**
 * Poll one feed and idempotently create a draft work entry per new post.
 * Keyed on the post's guid (or link) so re-polls never duplicate. Returns the
 * count of newly created drafts. Write-trust forces every entry to a private,
 * agent-drafted review draft (source `"rss"`).
 */
export async function pollFeedForBuilder(
  builderId: string,
  feedUrl: string,
): Promise<{ created: number; posts: number }> {
  const xml = await fetchFeed(feedUrl);
  if (!xml) {
    return { created: 0, posts: 0 };
  }
  const posts = parseFeed(xml);
  let created = 0;
  for (const post of posts) {
    const result = await createDraftFromPost(builderId, post);
    if (result.created) {
      created++;
    }
  }
  return { created, posts: posts.length };
}

/**
 * Create a single draft work entry from a parsed post. Exposed for tests.
 * The `"rss"` source is forced to a draft by write-trust; we pass that through
 * explicitly so the stored entry is honest even at the low-level create path.
 */
export async function createDraftFromPost(
  builderId: string,
  post: FeedPost,
): Promise<{ id: string; created: boolean }> {
  const trust = applyWriteTrust("rss", "public");
  return createWorkEntryIdempotent(builderId, post.guid, {
    source: "rss",
    title: post.title,
    visibility: trust.visibility,
    agentDrafted: trust.agentDrafted,
    occurredAt: post.publishedAt ?? new Date(),
    sourceRef: post.guid,
    ...(post.link ? { evidenceLinks: [post.link] } : {}),
  });
}
