import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { papersInputSchema } from "@/papers/contracts";
import { readPapers, savePapers } from "@/papers/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/builder/papers: the papers this person says they hold. */
export function GET(request: Request) {
  return recordRequest(request, async (uid) =>
    buildJson(await readPapers(uid)),
  );
}

/** PUT /api/builder/papers: replace the papers they hold. */
export function PUT(request: Request) {
  return recordRequest(request, async (uid) => {
    const input = await readBuildBody(request, papersInputSchema);
    return buildJson(await savePapers(uid, input));
  });
}
