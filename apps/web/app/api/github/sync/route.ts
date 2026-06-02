import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { decryptToken } from "@/lib/tokenEncryption";
import {
  getBuilderWithToken,
  getBuilderProjects,
  updateBuilder,
} from "@/services/domainService";
import { fetchGitHubStats } from "@/services/githubStatsService";
import {
  createWorkEntriesFromCommits,
  createWorkEntriesFromReleases,
} from "@/services/workEntryService";
import { logger } from "@/utils/logger";

/**
 * POST /api/github/sync
 * Re-syncs GitHub stats for the authenticated builder.
 * Requires a stored encrypted access token from prior OAuth.
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilderWithToken(decoded.uid);
  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  // Resolve a GitHub access token. Prefer the builder's stored OAuth token; in
  // development, fall back to a GITHUB_TOKEN env PAT so local sync works without
  // prod's OAuth app or encryption key. The fallback is gated to non-production
  // so an env token can never act on behalf of another user in prod.
  const devFallbackToken =
    process.env.NODE_ENV !== "production"
      ? process.env["GITHUB_TOKEN"]
      : undefined;

  let accessToken: string | undefined;
  if (builder.githubAccessToken) {
    try {
      accessToken = decryptToken(builder.githubAccessToken);
    } catch (err) {
      // The stored token was sealed under a different OAUTH_ENCRYPTION_KEY/
      // SESSION_SECRET (e.g. another environment). Recover via the dev PAT if
      // present; otherwise this is a user-resolvable reconnect.
      logger.warn("GitHub access token could not be decrypted", err);
      accessToken = devFallbackToken;
    }
  } else {
    accessToken = devFallbackToken;
  }

  if (!accessToken) {
    return NextResponse.json(
      {
        error: builder.githubAccessToken ? "token_invalid" : "not_connected",
        message: builder.githubAccessToken
          ? "Saved GitHub connection is stale. Reconnect GitHub."
          : "No GitHub token stored. Connect GitHub first.",
        reconnectUrl: "/api/github/connect",
      },
      { status: 400 },
    );
  }

  if (!builder.githubUsername) {
    return NextResponse.json(
      { error: "not_connected", message: "No GitHub username found." },
      { status: 400 },
    );
  }

  try {
    const stats = await fetchGitHubStats(accessToken, builder.githubUsername);
    await updateBuilder(decoded.uid, { githubStats: stats } as Record<
      string,
      unknown
    >);

    // Backfill WorkEntries from synced stats (dedup handles overlap)
    const projects = await getBuilderProjects(decoded.uid);
    if (stats.recentCommits?.length) {
      void createWorkEntriesFromCommits(
        decoded.uid,
        stats.recentCommits,
        projects,
      );
    }
    if (stats.releases?.length) {
      void createWorkEntriesFromReleases(decoded.uid, stats.releases, projects);
    }

    return NextResponse.json({ ok: true, syncedAt: stats.syncedAt });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    // GitHub token was revoked
    if (message.includes("401") || message.includes("Bad credentials")) {
      return NextResponse.json(
        {
          error: "token_revoked",
          message: "GitHub token was revoked. Please reconnect.",
          reconnectUrl: "/api/github/connect",
        },
        { status: 401 },
      );
    }

    return NextResponse.json(
      { error: "sync_failed", message },
      { status: 500 },
    );
  }
}
