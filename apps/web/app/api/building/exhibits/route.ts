import {
  authenticatedBuildRequest,
  buildJson,
  readBuildBody,
} from "@/building/http";
import { exhibitCommandSchema } from "@/exhibits/contracts";
import { executeExhibit, listOwnedExhibits } from "@/exhibits/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) =>
    buildJson({ exhibits: await listOwnedExhibits(actorId) }),
  );
}
export function POST(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    const command = await readBuildBody(request, exhibitCommandSchema);
    return buildJson({ exhibit: await executeExhibit(actorId, command) });
  });
}
