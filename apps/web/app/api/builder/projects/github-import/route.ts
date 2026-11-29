import { projectCreateInputSchema } from "@buffalo/schema";
import { z } from "zod";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { getBuilder } from "@/builders/service";
import { BuilderCapError, builderCapResponse } from "@/lib/builderCaps";
import { readJsonBody } from "@/lib/http/body";
import { enforce } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { tieNewWorkProject } from "@/projectImport/workProject";
import { getProjects } from "@/projects/repository";
import { createProject } from "@/projects/service";

/**
 * GET /api/builder/projects/github-import
 * Returns GitHub repos available for import (topRepos minus already-imported).
 */
export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }

  if (!builder.githubStats?.topRepos?.length) {
    return jsonResponse({ repos: [], message: "No GitHub repos synced" });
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

  return jsonResponse({ repos: availableRepos });
}

/**
 * POST /api/builder/projects/github-import
 * Batch-import selected GitHub repos as projects.
 * Body: { repos: Array<{ name, url, description?, language? }> }
 */
export async function POST(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforce("api.write", decoded.uid);
  if (limited) {
    return limited;
  }

  const parsed = z
    .object({
      repos: z
        .array(
          z.object({
            name: z.string(),
            url: z.string().url(),
            description: z.string().nullable().optional(),
            language: z.string().nullable().optional(),
          }),
        )
        .min(1)
        .max(10),
    })
    .strict()
    .safeParse(await readJsonBody(request).catch(() => null));
  if (!parsed.success) {
    return jsonResponse(
      { error: "Select between 1 and 10 valid repositories" },
      { status: 400 },
    );
  }
  const inputs = z
    .array(
      projectCreateInputSchema.pick({
        title: true,
        description: true,
        githubRepoUrl: true,
        privacy: true,
      }),
    )
    .safeParse(
      parsed.data.repos.map((repo) => ({
        title: repo.name,
        description: repo.description ?? "",
        githubRepoUrl: repo.url,
        privacy: "private",
      })),
    );
  if (!inputs.success) {
    return jsonResponse(
      { error: "Invalid GitHub repository data" },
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
  let capReached: BuilderCapError | null = null;
  for (const input of inputs.data) {
    const url = input.githubRepoUrl!;
    const key = url.replace(/\/$/, "").toLowerCase();
    if (importedUrls.has(key)) {
      continue;
    }
    try {
      const project = await createProject(decoded.uid, input);
      await tieNewWorkProject(decoded.uid, project);
      created.push(project);
    } catch (error) {
      if (!(error instanceof BuilderCapError)) {
        throw error;
      }
      capReached = error;
      break;
    }
    importedUrls.add(key);
  }

  if (capReached && created.length === 0) {
    return builderCapResponse(capReached);
  }
  return jsonResponse(
    {
      projects: created,
      imported: created.length,
      capReached: capReached !== null,
      // Omitted from the JSON when the import finished under the cap.
      capMessage: capReached?.message,
    },
    { status: 201 },
  );
}
