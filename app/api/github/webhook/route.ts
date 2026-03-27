import { NextResponse } from "next/server";

import {
  updateBuilder,
  getBuilderProjects,
} from "@/services/acceleratorService";
import { adminDb } from "@/services/firebaseAdmin";
import { createWorkEntriesFromCommits } from "@/services/workEntryService";
import type { GitHubStats } from "@/types/accelerator";

interface WebhookPayload {
  sender?: { login?: string };
  repository?: { html_url?: string; name?: string };
  deployment_status?: { state?: string };
  commits?: Array<{
    message?: string;
    timestamp?: string;
    id?: string;
  }>;
}

/**
 * POST /api/github/webhook
 * Receives GitHub webhook events and updates builder project page data.
 * On push events, incrementally updates githubStats without a full re-sync.
 */
export async function POST(request: Request) {
  const event = request.headers.get("x-github-event");
  if (!event) {
    return NextResponse.json(
      { error: "Missing event header" },
      { status: 400 },
    );
  }

  let payload: WebhookPayload;
  try {
    payload = (await request.json()) as WebhookPayload;
  } catch (_err) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const senderLogin = payload.sender?.login;
  if (!senderLogin) {
    return NextResponse.json({ ok: true, skipped: "no sender" });
  }

  // Find builder by GitHub username
  const buildersSnap = await adminDb
    .collection("builders")
    .where("githubUsername", "==", senderLogin)
    .limit(1)
    .get();

  if (buildersSnap.empty) {
    return NextResponse.json({ ok: true, skipped: "builder not found" });
  }

  const builderDoc = buildersSnap.docs[0]!;
  const builderId = builderDoc.id;

  if (event === "push") {
    const updates: Record<string, unknown> = { lastActiveAt: new Date() };
    const repoUrl = payload.repository?.html_url;
    if (repoUrl) {
      updates["githubRepoUrl"] = repoUrl;
    }

    // Incrementally update githubStats if it exists
    const existingStats = builderDoc.data()["githubStats"] as
      | GitHubStats
      | undefined;
    if (existingStats?.commitActivity) {
      const pushCommitCount = payload.commits?.length ?? 1;

      // Increment current week's commit count
      const updatedActivity = [...existingStats.commitActivity];
      updatedActivity[51] = (updatedActivity[51] ?? 0) + pushCommitCount;

      // Prepend push commits to recentCommits
      const newCommits: GitHubStats["recentCommits"] = [];
      const repoName = payload.repository?.name ?? "";
      if (payload.commits) {
        for (const c of payload.commits.slice(0, 5)) {
          newCommits.push({
            message: (c.message ?? "").split("\n")[0]!.slice(0, 120),
            date: c.timestamp ?? new Date().toISOString(),
            repo: repoName,
            sha: (c.id ?? "").slice(0, 7),
          });
        }
      }

      const updatedRecentCommits = [
        ...newCommits,
        ...(existingStats.recentCommits ?? []),
      ].slice(0, 20);

      updates["githubStats"] = {
        ...existingStats,
        commitActivity: updatedActivity,
        recentCommits: updatedRecentCommits,
        syncedAt: new Date().toISOString(),
      };
    }

    await updateBuilder(builderId, updates);

    // Fire-and-forget: create WorkEntry docs from push commits
    if (payload.commits && payload.commits.length > 0) {
      const repoUrl = payload.repository?.html_url ?? "";
      const repoName = payload.repository?.name ?? "";
      const projects = await getBuilderProjects(builderId);
      const commits = payload.commits.map((c) => ({
        message: (c.message ?? "").split("\n")[0]!.slice(0, 120),
        date: c.timestamp ?? new Date().toISOString(),
        repo: repoName,
        sha: c.id ?? "",
        repoUrl,
      }));
      // Don't await — non-blocking
      void createWorkEntriesFromCommits(builderId, commits, projects);
    }

    return NextResponse.json({ ok: true, event: "push", builder: builderId });
  }

  if (event === "deployment_status") {
    if (payload.deployment_status?.state === "success") {
      await updateBuilder(builderId, {
        lastActiveAt: new Date(),
        projectUrlStatus: "live" as const,
        projectUrlLastChecked: new Date(),
      });
    }
    return NextResponse.json({
      ok: true,
      event: "deployment_status",
      builder: builderId,
    });
  }

  return NextResponse.json({ ok: true, event, skipped: "unhandled event" });
}
