import { authenticatedBuildRequest } from "@/building/http";
import { exhibitCommandSchema } from "@/exhibits/contracts";
import { executeExhibit, listOwnedExhibits } from "@/exhibits/service";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";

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
