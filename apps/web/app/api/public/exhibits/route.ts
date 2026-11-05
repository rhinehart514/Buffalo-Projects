import { getPublicExhibit, listPublicExhibits } from "@/exhibits/service";
import { publicReadRequest } from "@/lib/http/publicReadRequest";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request) {
  return publicReadRequest(
    request,
    {
      invalidMessage: "Invalid identifier",
      unavailableMessage: "Exhibits are temporarily unavailable",
    },
    async (params, id, cursor) => {
      if (id) {
        const exhibit = await getPublicExhibit(id);
        return buildJson({ exhibit }, exhibit ? 200 : 404);
      }
      return buildJson(
        await listPublicExhibits(cursor, params.get("scienceFair") === "true"),
      );
    },
  );
}
