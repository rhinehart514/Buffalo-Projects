import { briefMarkdown, briefOpSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { changeBrief, readBrief } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * GET /api/projects/:id/brief: what the project is and what agents may touch,
 * versioned. `?format=md` answers with the Markdown an agent's context file holds.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const read = await readBrief(adminDb, grant, projectId, new Date());
    const markdown = briefMarkdown({
      name: read.project.name,
      line: read.project.line,
      status: read.project.status,
      stage: read.state.stage,
      brief: read.project.brief,
      nextStage: read.state.nextStage,
    });
    if (new URL(request.url).searchParams.get("format") === "md") {
      return new Response(markdown, {
        headers: {
          "content-type": "text/markdown; charset=utf-8",
          "cache-control": "no-store",
          "x-buffalo-brief": String(read.project.brief.version),
        },
      });
    }
    return buildJson({
      version: read.project.brief.version,
      stage: read.state.stage,
      status: read.project.status,
      brief: read.project.brief,
      boundaries: read.state.boundaries,
      nextStage: read.state.nextStage,
      markdown,
    });
  });
}

/** POST /api/projects/:id/brief { op, ... }: one change. Agents may only propose. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const op = await readRecordBody(request, briefOpSchema);
    const project = await changeBrief(
      adminDb,
      grant,
      projectId,
      op,
      new Date(),
    );
    return buildJson({ project });
  });
}
