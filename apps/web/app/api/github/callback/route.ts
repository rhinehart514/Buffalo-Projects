import { NextResponse } from "next/server";

import { encryptToken } from "@/lib/tokenEncryption";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { getBuilder, updateBuilder } from "@/services/domainService";
import { fetchGitHubStats } from "@/services/githubStatsService";
import { logger } from "@/utils/logger";

/**
 * GET /api/github/callback
 * GitHub OAuth callback. Exchanges code for token, fetches profile + repos,
 * updates the builder with GitHub data.
 */
export async function GET(request: Request) {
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

  let uid: string;
  try {
    const decoded = JSON.parse(
      Buffer.from(state, "base64url").toString("utf8"),
    ) as { uid: string; ts: number; returnTo?: string };
    uid = decoded.uid;
    if (
      decoded.returnTo &&
      decoded.returnTo.startsWith("/") &&
      !decoded.returnTo.startsWith("//")
    ) {
      returnPath = decoded.returnTo;
    }
    if (Date.now() - decoded.ts > 10 * 60 * 1000) {
      return NextResponse.redirect(landing({ github: "error", reason: "expired" }));
    }
  } catch (err) {
    logger.error("Failed to decode GitHub OAuth state:", err);
    return NextResponse.redirect(
      `${siteUrl}/app?github=error&reason=invalid_state`,
    );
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
    if (!tokenData.access_token) {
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

    const githubUser = (await userRes.json()) as {
      login: string;
      avatar_url?: string;
      bio?: string;
    };
    const repos = (await reposRes.json()) as Array<{
      html_url?: string;
      language?: string;
      topics?: string[];
    }>;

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
    }

    // Fetch full GitHub stats before redirecting so Now has data on load
    try {
      const stats = await fetchGitHubStats(accessToken, githubUser.login);
      updates["githubStats"] = stats;
    } catch (_err) {
      // Stats fetch failed — still save the connection, user can re-sync later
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

    return NextResponse.redirect(landing({ github: "connected" }));
  } catch (err) {
    logger.error("Failed to fetch GitHub profile/repos:", err);
    return NextResponse.redirect(
      landing({ github: "error", reason: "fetch_failed" }),
    );
  }
}
