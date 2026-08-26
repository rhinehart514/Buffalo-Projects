import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { OAUTH_STATE_COOKIE, verifyOAuthState } from "@/lib/oauthState";
import { encryptToken } from "@/lib/tokenEncryption";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { getBuilder, updateBuilder } from "@/services/domainService";
import type { GitHubStats } from "@/types/domain";
import { logger } from "@/utils/logger";

interface GitHubRepoSummary {
  name?: string;
  html_url?: string;
  stargazers_count?: number;
  forks_count?: number;
  language?: string | null;
  description?: string | null;
  updated_at?: string | null;
  pushed_at?: string | null;
  fork?: boolean;
  archived?: boolean;
  topics?: string[];
}

function buildFastGitHubStats(repos: GitHubRepoSummary[]): GitHubStats {
  const visibleRepos = repos.filter((repo) => !repo.fork && !repo.archived);
  const languages: Record<string, number> = {};
  let totalStars = 0;
  let totalForks = 0;

  for (const repo of visibleRepos) {
    totalStars += repo.stargazers_count ?? 0;
    totalForks += repo.forks_count ?? 0;
    if (repo.language) {
      languages[repo.language] = (languages[repo.language] ?? 0) + 1;
    }
  }

  return {
    commitActivity: new Array(52).fill(0) as number[],
    languages,
    totalStars,
    totalForks,
    repoCount: visibleRepos.length,
    topRepos: visibleRepos.slice(0, 6).flatMap((repo) => {
      if (!repo.name || !repo.html_url) {
        return [];
      }
      return [
        {
          name: repo.name,
          url: repo.html_url,
          stars: repo.stargazers_count ?? 0,
          forks: repo.forks_count ?? 0,
          language: repo.language ?? null,
          description: repo.description ?? null,
          updatedAt: repo.updated_at ?? repo.pushed_at ?? "",
        },
      ];
    }),
    recentCommits: [],
    releases: [],
    syncedAt: new Date().toISOString(),
  };
}

/**
 * GET /api/github/callback
 * GitHub OAuth callback. Exchanges code for token, fetches profile + repos,
 * updates the builder with GitHub data.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000";

  if (!code || !state) {
    return NextResponse.redirect(
      `${siteUrl}/app?github=error&reason=missing_params`,
    );
  }

  // Where to send the user when the round-trip finishes. Set from the signed
  // state once decoded; defaults to the workspace. The connect route already
  // guaranteed it's a same-origin relative path, but re-validate defensively.
  let returnPath = "/app";
  const landing = (params: Record<string, string>): string => {
    const url = new URL(returnPath, siteUrl);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    return url.toString();
  };

  // Verify the signed + nonce-bound state before trusting any of it. A forged
  // or replayed state — or one minted in a different browser — fails here and
  // never reaches the token exchange or the builder write.
  const verified = verifyOAuthState(
    state,
    request.cookies.get(OAUTH_STATE_COOKIE.github)?.value,
  );
  if (!verified) {
    return NextResponse.redirect(
      `${siteUrl}/app?github=error&reason=invalid_state`,
    );
  }
  const uid = verified.uid;
  if (verified.returnTo) {
    returnPath = verified.returnTo;
  }

  const clientId = process.env["GITHUB_CLIENT_ID"];
  const clientSecret = process.env["GITHUB_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      landing({ github: "error", reason: "not_configured" }),
    );
  }

  // Exchange code for access token
  let accessToken: string;
  try {
    const tokenRes = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
        }),
      },
    );
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(
        landing({ github: "error", reason: "token_failed" }),
      );
    }
    accessToken = tokenData.access_token;
  } catch (err) {
    logger.error("Failed to exchange GitHub OAuth token:", err);
    return NextResponse.redirect(
      landing({ github: "error", reason: "token_error" }),
    );
  }

  // Fetch GitHub profile + repos, update builder
  try {
    const headers = { Authorization: `Bearer ${accessToken}` };

    const [userRes, reposRes] = await Promise.all([
      fetch("https://api.github.com/user", { headers }),
      fetch(
        "https://api.github.com/user/repos?sort=pushed&per_page=10&type=owner",
        { headers },
      ),
    ]);

    if (!userRes.ok || !reposRes.ok) {
      throw new Error("GitHub profile or repository request failed");
    }

    const githubUser = (await userRes.json()) as {
      login: string;
      avatar_url?: string;
      bio?: string;
    };
    const repos = (await reposRes.json()) as GitHubRepoSummary[];

    const builder = (await getBuilder(uid)) as {
      socialLinks?: Record<string, string>;
      avatarUrl?: string;
      bio?: string;
      githubRepoUrl?: string;
      tags?: string[];
    } | null;
    if (!builder) {
      return NextResponse.redirect(
        landing({ github: "error", reason: "builder_not_found" }),
      );
    }

    const updates: Record<string, unknown> = {
      githubUsername: githubUser.login,
      githubAccessToken: encryptToken(accessToken),
      socialLinks: {
        ...builder.socialLinks,
        github: `https://github.com/${githubUser.login}`,
      },
    };

    if (!builder.avatarUrl && githubUser.avatar_url) {
      updates["avatarUrl"] = githubUser.avatar_url;
    }
    if (!builder.bio && githubUser.bio) {
      updates["bio"] = githubUser.bio;
    }

    if (Array.isArray(repos) && repos.length > 0) {
      if (!builder.githubRepoUrl && repos[0]?.html_url) {
        updates["githubRepoUrl"] = repos[0].html_url;
      }

      // Auto-detect tags from repo languages + topics
      const detectedTags = new Set<string>(builder.tags ?? []);
      for (const repo of repos.slice(0, 5)) {
        if (repo.language) {
          detectedTags.add(repo.language.toLowerCase());
        }
        if (Array.isArray(repo.topics)) {
          for (const topic of repo.topics.slice(0, 5)) {
            detectedTags.add(topic.toLowerCase());
          }
        }
      }
      updates["tags"] = Array.from(detectedTags).slice(0, 10);
      updates["githubStats"] = buildFastGitHubStats(repos);
    }

    await updateBuilder(uid, updates);

    // Activation-depth: a real source is now connected end-to-end. Fired after
    // the builder write succeeds, before the success redirect. This is the only
    // path that reaches a genuine `github=connected` state. Awaited per
    // convention (self-catches, never throws).
    await recordDiscoveryEvent("source_connected", {
      builderId: uid,
      provider: "github",
      githubUsername: githubUser.login,
    });

    const successResponse = NextResponse.redirect(
      landing({ github: "connected" }),
    );
    successResponse.cookies.set(OAUTH_STATE_COOKIE.github, "", {
      path: "/",
      maxAge: 0,
    });
    return successResponse;
  } catch (err) {
    logger.error("Failed to fetch GitHub profile/repos:", err);
    return NextResponse.redirect(
      landing({ github: "error", reason: "fetch_failed" }),
    );
  }
}
