import { publicReadRequest } from "@/lib/http/publicReadRequest";
import { buildJson } from "@/lib/http/response";
import { askStatusFilter } from "@/projectAsks/core";
import { getPublicAsk, listPublicAsks } from "@/projectAsks/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request) {
  return publicReadRequest(
    request,
    {
      invalidMessage: "Invalid search parameters",
      unavailableMessage: "Public asks are temporarily unavailable",
      queryMax: 120,
    },
    async (params, id, cursor) => {
      const query = params.get("query") ?? "";
      const status = askStatusFilter(params.get("status"));
      if (!status) {
        return buildJson({ error: "Invalid search parameters" }, 400);
      }
      if (id) {
        const ask = await getPublicAsk(id);
        return buildJson({ ask }, ask ? 200 : 404);
      }
      return buildJson(await listPublicAsks(cursor, query, status));
    },
  );
}
