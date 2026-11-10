import { httpResponse } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { findProject } from "@/projectImport/model";
import { pictureResponse } from "@/projectImport/picture";
import { readImportState } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/project-import/picture?repo=owner/name
 * The picture one of the signed-in person's own projects offers for itself.
 */
export function GET(request: Request) {
  return projectImportRequest(request, async (uid) => {
    const repo = new URL(request.url).searchParams.get("repo") ?? "";
    const state = await readImportState(uid);
    const project = state ? findProject(state, repo) : undefined;
    return project
      ? pictureResponse(project.pictureUrl)
      : httpResponse(null, { status: 404 });
  });
}
