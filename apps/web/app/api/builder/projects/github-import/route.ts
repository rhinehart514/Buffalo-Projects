import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { getProjects, createProject } from "@/services/projectService";

/**
 * GET /api/builder/projects/github-import
 * Returns GitHub repos available for import (topRepos minus already-imported).
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  if (!builder.githubStats?.topRepos?.length) {
    return NextResponse.json({ repos: [], message: "No GitHub repos synced" });
  }

  // Get existing projects to filter out already-imported repos
  const existingProjects = await getProjects(decoded.uid);
  const importedUrls = new Set(
    existingProjects
      .filter((p) => p.githubRepoUrl)
      .map((p) => p.githubRepoUrl!.replace(/\/$/, "").toLowerCase()),
  );

  const availableRepos = builder.githubStats.topRepos
    .filter(
      (repo) => !importedUrls.has(repo.url.replace(/\/$/, "").toLowerCase()),
    )
    .map((repo) => ({
      name: repo.name,
      url: repo.url,
      description: repo.description,
      language: repo.language,
      stars: repo.stars,
      forks: repo.forks,
      updatedAt: repo.updatedAt,
    }));

  return NextResponse.json({ repos: availableRepos });
}

/**
 * POST /api/builder/projects/github-import
 * Batch-import selected GitHub repos as projects.
 * Body: { repos: Array<{ name, url, description?, language? }> }
 */
export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    repos?: Array<{
      name: string;
      url: string;
      description?: string | null;
      language?: string | null;
    }>;
  };

  if (!body.repos?.length) {
    return NextResponse.json({ error: "No repos selected" }, { status: 400 });
  }

  if (body.repos.length > 10) {
    return NextResponse.json(
      { error: "Maximum 10 repos per import" },
      { status: 400 },
    );
  }

  // Dedup against existing projects
  const existingProjects = await getProjects(decoded.uid);
  const importedUrls = new Set(
    existingProjects
      .filter((p) => p.githubRepoUrl)
      .map((p) => p.githubRepoUrl!.replace(/\/$/, "").toLowerCase()),
  );

  const created = [];
  for (const repo of body.repos) {
    if (importedUrls.has(repo.url.replace(/\/$/, "").toLowerCase())) {
      continue; // already imported
    }

    const project = await createProject(decoded.uid, {
      title: repo.name,
      description: repo.description ?? "",
      githubRepoUrl: repo.url,
      privacy: "private",
    });
    created.push(project);
  }

  return NextResponse.json(
    { projects: created, imported: created.length },
    { status: 201 },
  );
}
