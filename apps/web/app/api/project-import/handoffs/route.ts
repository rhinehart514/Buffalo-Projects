import { createHandoffSchema, handoffStatusSchema } from "@buffalo/schema";

import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { createHandoff, listHandoffs } from "@/agentDelegation/repositoryTasks";
import { projectImportRequest } from "@/projectImport/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/project-import/handoffs[?status=queued]: work for the owner's agents, newest first. */
export function GET(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const raw = new URL(request.url).searchParams.get("status");
    const status = raw ? handoffStatusSchema.parse(raw) : undefined;
    return buildJson({ handoffs: await listHandoffs(uid, status) });
  });
}

/** POST /api/project-import/handoffs { repo, kind, analysis?, problem? }: queue work for your agent. */
export function POST(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const body = await readBuildBody(request, createHandoffSchema);
    return buildJson({ handoff: await createHandoff(uid, body) }, 201);
  });
}
