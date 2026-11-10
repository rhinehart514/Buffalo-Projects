import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { wantsInputSchema } from "@/wants/contracts";
import { readWants, saveWants } from "@/wants/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/builder/wants: what the person is after, and their terms. */
export function GET(request: Request) {
  return recordRequest(request, async (uid) => buildJson(await readWants(uid)));
}

/** PUT /api/builder/wants: say it again, or say something new. */
export function PUT(request: Request) {
  return recordRequest(request, async (uid) => {
    const input = await readBuildBody(request, wantsInputSchema);
    return buildJson(await saveWants(uid, input));
  });
}
