import { modelChangeRequestSchema } from "@/projectModel/contracts";
import {
  buildJson,
  projectFromQuery,
  projectModelRequest,
  readBuildBody,
} from "@/projectModel/http";
import { changeProjectModel, readProjectModel } from "@/projectModel/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/project-model?projectId=…[&ownerId=…] */
export function GET(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const reference = await projectFromQuery(request, actorId);
    return buildJson(await readProjectModel(actorId, reference));
  });
}

/** POST /api/project-model { project, expectedRevision, changes } */
export function POST(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const body = await readBuildBody(request, modelChangeRequestSchema);
    return buildJson(
      await changeProjectModel(
        actorId,
        body.project,
        body.expectedRevision,
        body.changes,
      ),
    );
  });
}
