import { createHandoffSchema } from "@buffalo/schema";
import { z } from "zod";

import { createHandoff } from "@/agentDelegation/repositoryTasks";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const batchSchema = createHandoffSchema
  .omit({ repo: true })
  .extend({ repos: z.array(createHandoffSchema.shape.repo).min(1).max(50) });

/**
 * POST /api/project-import/handoffs/batch { repos, kind, analysis? }: the same
 * work for several projects in one request, so "run this on every project" is
 * one call and not one per project. Answers which were queued and which
 * couldn't be.
 */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const { repos, ...work } = await readBuildBody(request, batchSchema);
    const queued: string[] = [];
    const missing: string[] = [];
    for (const repo of new Set(repos)) {
      try {
        await createHandoff(uid, { ...work, repo });
        queued.push(repo);
      } catch {
        missing.push(repo);
      }
    }
    if (queued.length === 0) {
      return buildJson(
        { error: "None of those projects could be queued", queued, missing },
        422,
      );
    }
    return buildJson({ queued, missing }, 201);
  });
}
