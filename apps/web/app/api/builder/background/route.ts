import { backgroundInputSchema } from "@/background/contracts";
import { readBackground, saveBackground } from "@/background/store";
import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/builder/background: the lines the person kept about their past work. */
export function GET(request: Request) {
  return recordRequest(request, async (uid) =>
    buildJson(await readBackground(uid)),
  );
}

/** PUT /api/builder/background: paste it again; only the new lines are kept. */
export function PUT(request: Request) {
  return recordRequest(request, async (uid) => {
    const input = await readBuildBody(request, backgroundInputSchema);
    return buildJson(await saveBackground(uid, input));
  });
}
