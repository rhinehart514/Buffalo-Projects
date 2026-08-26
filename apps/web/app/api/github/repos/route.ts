import { NextResponse } from "next/server";

import { normalizeRepoUrl, summarizeGitHubRepos } from "./helpers";
import type { GitHubRepoApi, GitHubRepoSummary } from "./types";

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

interface CacheEntry {
  expiresAt: number;
  payload: { repos: GitHubRepoSummary[] };
}

const CACHE_TTL_MS = 60 * 1000;
const cache = new Map<string, CacheEntry>();

function privateJson<T>(body: T, status?: number): NextResponse {
  const headers = { "Cache-Control": "private, no-store" };
  if (status === undefined) {
    return NextResponse.json(body, { headers });
  }
  return NextResponse.json(body, { status, headers });
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  const uid = decoded.uid;

  // Per-user cache (60s)
  const cached = cache.get(uid);
  if (cached && cached.expiresAt > Date.now()) {
    return privateJson({ ok: true, ...cached.payload });
  }

  let builder: Awaited<ReturnType<typeof getBuilderWithToken>>;
  try {
    builder = await getBuilderWithToken(uid);
  } catch (err) {
    logger.error("Failed to load builder for GitHub repos", err);
    return privateJson({ ok: false, error: "github_error" }, 500);
  }
  if (!builder) {
    return privateJson({ error: "Builder not found" }, 404);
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
    return privateJson(
      { ok: false, error: "github_disconnected", code: "RECONNECT_GITHUB" },
      200,
    );
  }

  let ghRes: Response;
  try {
    ghRes = await fetch(
      "https://api.github.com/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      },
    );
  } catch (err) {
    logger.error("GitHub /user/repos request failed", err);
    return privateJson({ ok: false, error: "github_error" }, 502);
  }

  if (ghRes.status === 401) {
    return privateJson(
      { ok: false, error: "github_disconnected", code: "RECONNECT_GITHUB" },
      200,
    );
  }

  if (ghRes.status === 403) {
    const reset = ghRes.headers.get("x-ratelimit-reset");
    const retryAfter = reset
      ? Math.max(0, Number.parseInt(reset, 10) - Math.floor(Date.now() / 1000))
      : 60;
    return privateJson(
      { ok: false, error: "rate_limited", retryAfter },
      200,
    );
  }

  if (!ghRes.ok) {
    logger.error("GitHub /user/repos failed", {
      status: ghRes.status,
      statusText: ghRes.statusText,
    });
    return privateJson(
      { ok: false, error: "github_error", status: ghRes.status },
      502,
    );
  }

  let repos: GitHubRepoApi[];
  try {
    const payload: unknown = await ghRes.json();
    if (!Array.isArray(payload)) {
      return privateJson({ ok: false, error: "github_error" }, 502);
    }
    // SAFETY: GitHub's successful /user/repos response is the repository array contract.
    repos = payload as GitHubRepoApi[];
  } catch (err) {
    logger.error("GitHub repository response was invalid", err);
    return privateJson({ ok: false, error: "github_error" }, 502);
  }

  let existingProjects: Awaited<ReturnType<typeof getProjects>>;
  try {
    existingProjects = await getProjects(uid);
  } catch (err) {
    logger.error("Failed to load projects for GitHub repo import state", err);
    return privateJson({ ok: false, error: "github_error" }, 500);
  }
  const importedUrls = new Set(
    existingProjects
      .filter((p) => p.githubRepoUrl)
      .map((p) => normalizeRepoUrl(p.githubRepoUrl!)),
  );

  const summary: GitHubRepoSummary[] = summarizeGitHubRepos(
    repos,
    importedUrls,
  );

  cache.set(uid, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload: { repos: summary },
  });

  return privateJson({ ok: true, repos: summary });
}
