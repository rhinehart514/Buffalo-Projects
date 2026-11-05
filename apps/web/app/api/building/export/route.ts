import { recordIdSchema } from "@buffalo/schema";

import { authenticatedBuildRequest } from "@/building/http";
import { buildExportSectionSchema, readBuildExport } from "@/building/privacy";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    const params = new URL(request.url).searchParams;
    const section = buildExportSectionSchema.safeParse(
      params.get("section") ?? "cycles",
    );
    const cursor = params.get("cursor");
    if (
      !section.success ||
      (cursor !== null && !recordIdSchema.safeParse(cursor).success)
    ) {
      return buildJson(
        { error: "Choose a supported export section and continuation" },
        400,
      );
    }
    return buildJson(await readBuildExport(actorId, section.data, cursor));
  });
}
