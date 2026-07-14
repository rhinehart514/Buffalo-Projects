import { NextResponse } from "next/server";

import { decryptToken } from "@/lib/tokenEncryption";
import {
  getBuilderProjects,
  getBuilderWithToken,
  listActiveBuilders,
  updateBuilder,
} from "@/services/domainService";
import { backfillGitHubRichness } from "@/services/githubRichnessService";
import { fetchGitHubStats } from "@/services/githubStatsService";
import {
  createWorkEntriesFromCommits,
  createWorkEntriesFromReleases,
} from "@/services/workEntryService";
import { logger } from "@/utils/logger";

// Vercel cron secret for authentication
const CRON_SECRET = process.env["CRON_SECRET"];

// Stay under Vercel's 60s function cap; report anything we couldn't reach.
const DEADLINE_MS = 50_000;

function repoKey(value: string): string {
  return value
    .trim()
    .replace(/^https?:\/\/(?:www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

function selectedRepoNames(repos: string[] | undefined): Set<string> | null {
  if (repos === undefined) {
    return null;
  }
  return new Set(
    repos.flatMap((repo) => {
      const key = repoKey(repo);
      const name = key.split("/").at(-1);
      return name ? [key, name] : [key];
    }),
  );
}

function repoIsSelected(repo: string, selected: Set<string> | null): boolean {
  if (selected === null) {
    return true;
  }
  const key = repoKey(repo);
  const name = key.split("/").at(-1) ?? key;
  return selected.has(key) || selected.has(name);
}

/**
 * POST /api/cron/github-sync
 *
 * Daily re-sync of GitHub stats + work-entry backfill for every builder
 * with a connected GitHub account. This is what makes "connect once and
 * commits aggregate automatically" true — without it, sync only happens
 * when a builder presses the button in settings.
 *
 * Interactive twin: /api/github/sync (same fetch + backfill per builder).
 * Unlike the interactive route there is no dev-PAT fallback here: a shared
 * env token must never act on behalf of arbitrary builders.
 */
export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startTime = Date.now();
  let synced = 0;
  let failed = 0;
  let skipped = 0;

  try {
    const builders = (await listActiveBuilders()).filter(
      (b) => b.githubUsername,
    );
    logger.info(
      `GitHub sync cron: ${builders.length} connected builders to sync`,
    );

    let deadlineHit = false;
    for (const candidate of builders) {
      if (Date.now() - startTime > DEADLINE_MS) {
        deadlineHit = true;
        break;
      }
      try {
        // Listings strip encrypted tokens; re-read the full doc per builder.
        const builder = await getBuilderWithToken(candidate.uid);
        if (!builder?.githubAccessToken || !builder.githubUsername) {
          skipped++;
          continue;
        }

        let accessToken: string;
        try {
          accessToken = decryptToken(builder.githubAccessToken);
        } catch {
          // Sealed under a different key (or corrupted) — builder-resolvable
          // via reconnect, not something the cron can fix.
          skipped++;
          continue;
        }

        const stats = await fetchGitHubStats(
          accessToken,
          builder.githubUsername,
        );
        await updateBuilder(builder.uid, { githubStats: stats } as Record<
          string,
          unknown
        >);

        // Work ingestion is opt-in. Stats may refresh independently, but the
        // cron never creates record entries unless the builder enabled it.
        if (builder.githubAutoLog !== true) {
          synced++;
          continue;
        }

        const selected = selectedRepoNames(builder.githubSyncRepos);
        const recentCommits = (stats.recentCommits ?? []).filter((commit) =>
          repoIsSelected(commit.repo, selected),
        );
        const releases = (stats.releases ?? []).filter((release) =>
          repoIsSelected(release.repo, selected),
        );

        // Backfill work entries (deterministic provider refs make re-runs idempotent).
        // Awaited, unlike the interactive route: a cron invocation may be
        // frozen the moment the response returns.
        const projects = await getBuilderProjects(builder.uid);
        if (recentCommits.length) {
          await createWorkEntriesFromCommits(
            builder.uid,
            recentCommits,
            projects,
          );
        }
        if (releases.length) {
          await createWorkEntriesFromReleases(builder.uid, releases, projects);
        }

        // GitHub richness (Phase 2): backfill recent merged PRs + opened/closed
        // issues for builders without a webhook configured. Idempotent on the
        // PR/issue ref, so this never double-writes against the real-time
        // webhook path. Best-effort: a richness failure does not fail the
        // builder's stats sync.
        try {
          await backfillGitHubRichness(
            builder.uid,
            accessToken,
            builder.githubUsername,
            projects,
            selected === null ? undefined : { selectedRepos: selected },
          );
        } catch (richErr) {
          logger.warn(
            `GitHub richness backfill failed for ${candidate.uid}:`,
            richErr,
          );
        }
        synced++;
      } catch (err) {
        logger.error(`GitHub sync cron failed for ${candidate.uid}:`, err);
        failed++;
      }
    }

    const unreached = builders.length - synced - failed - skipped;
    if (deadlineHit && unreached > 0) {
      logger.warn(
        `GitHub sync cron hit ${DEADLINE_MS}ms deadline; ${unreached} builders not reached this run`,
      );
    }

    const duration = Date.now() - startTime;
    logger.info(
      `GitHub sync cron complete: ${synced} synced, ${skipped} skipped, ${failed} failed in ${duration}ms`,
    );

    return NextResponse.json({
      success: true,
      synced,
      skipped,
      failed,
      unreached,
      durationMs: duration,
    });
  } catch (err) {
    logger.error("GitHub sync cron failed:", err);
    return NextResponse.json({ error: "Cron failed" }, { status: 500 });
  }
}

export const GET = POST;
