import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { decryptToken } from "@/lib/tokenEncryption";
import { getBuilderWithToken } from "@/services/domainService";
import { getProjects } from "@/services/projectService";
import { logger } from "@/utils/logger";

/**
 * GET /api/github/repos
 * Lists the authenticated user's GitHub repositories using their stored OAuth token.
 * Marks repos that have already been imported as projects.
 *
 * Cached per-user for 60 seconds in-memory.
 *
 * Errors:
 *   - 401 Unauthorized: no/invalid Firebase ID token
 *   - { ok: false, error: 'github_disconnected', code: 'RECONNECT_GITHUB' } when GitHub returns 401
 *   - { ok: false, error: 'rate_limited', retryAfter } when GitHub returns 403
 */

export interface GitHubRepoSummary {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  language: string | null;
  private: boolean;
  pushed_at: string;
  topics: string[];
  alreadyImported: boolean;
}

interface CacheEntry {
  expiresAt: number;
  payload: { repos: GitHubRepoSummary[] };
}

const CACHE_TTL_MS = 60 * 1000;
const cache = new Map<string, CacheEntry>();

interface GitHubRepoApi {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  default_branch: string;
  language: string | null;
  private: boolean;
  pushed_at: string;
  topics?: string[];
}

function normalizeRepoUrl(url: string): string {
  return url.replace(/\/$/, "").toLowerCase();
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const uid = decoded.uid;

  // Per-user cache (60s)
  const cached = cache.get(uid);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({ ok: true, ...cached.payload });
  }

  const builder = await getBuilderWithToken(uid);
  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  // Resolve a GitHub access token. Prefer the builder's stored OAuth token; in
  // development, fall back to a GITHUB_TOKEN env PAT so local repo listing works
  // without prod's OAuth app or encryption key. Mirrors /api/github/sync; gated
  // to non-production so an env token can never act for another user in prod.
  const devFallbackToken =
    process.env.NODE_ENV !== "production"
      ? process.env["GITHUB_TOKEN"]
      : undefined;

  let accessToken: string | undefined;
  if (builder.githubAccessToken) {
    try {
      accessToken = decryptToken(builder.githubAccessToken);
    } catch (err) {
      logger.warn("Failed to decrypt GitHub token", err);
      accessToken = devFallbackToken;
    }
  } else {
    accessToken = devFallbackToken;
  }

  if (!accessToken) {
    return NextResponse.json(
      { ok: false, error: "github_disconnected", code: "RECONNECT_GITHUB" },
      { status: 200 },
    );
  }

  const ghRes = await fetch(
    "https://api.github.com/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );

  if (ghRes.status === 401) {
    return NextResponse.json(
      { ok: false, error: "github_disconnected", code: "RECONNECT_GITHUB" },
      { status: 200 },
    );
  }

  if (ghRes.status === 403) {
    const reset = ghRes.headers.get("x-ratelimit-reset");
    const retryAfter = reset
      ? Math.max(0, Number.parseInt(reset, 10) - Math.floor(Date.now() / 1000))
      : 60;
    return NextResponse.json(
      { ok: false, error: "rate_limited", retryAfter },
      { status: 200 },
    );
  }

  if (!ghRes.ok) {
    logger.error("GitHub /user/repos failed", {
      status: ghRes.status,
      statusText: ghRes.statusText,
    });
    return NextResponse.json(
      { ok: false, error: "github_error", status: ghRes.status },
      { status: 502 },
    );
  }

  const repos = (await ghRes.json()) as GitHubRepoApi[];

  const existingProjects = await getProjects(uid);
  const importedUrls = new Set(
    existingProjects
      .filter((p) => p.githubRepoUrl)
      .map((p) => normalizeRepoUrl(p.githubRepoUrl!)),
  );

  const summary: GitHubRepoSummary[] = repos.map((r) => ({
    id: r.id,
    name: r.name,
    full_name: r.full_name,
    description: r.description,
    html_url: r.html_url,
    default_branch: r.default_branch,
    language: r.language,
    private: r.private,
    pushed_at: r.pushed_at,
    topics: r.topics ?? [],
    alreadyImported: importedUrls.has(normalizeRepoUrl(r.html_url)),
  }));

  cache.set(uid, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload: { repos: summary },
  });

  return NextResponse.json({ ok: true, repos: summary });
}
