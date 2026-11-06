import { publicReadRequest } from "@/lib/http/publicReadRequest";
import { buildJson } from "@/lib/http/response";
import { getPublicOutput, listPublicOutputs } from "@/weeklyProduction/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  return publicReadRequest(
    request,
    {
      invalidMessage: "Invalid identifier",
      unavailableMessage: "The production record is temporarily unavailable",
    },
    async (_params, id, cursor) => {
      if (id) {
        const output = await getPublicOutput(id);
        return buildJson({ output }, output ? 200 : 404);
      }
      return buildJson(await listPublicOutputs(cursor));
    },
  );
}
