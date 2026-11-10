import { openExchangeSchema } from "@/exchanges/contracts";
import { recordRequest } from "@/exchanges/http";
import { createExchange, listExchanges } from "@/exchanges/store";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/builder/exchanges: everything between this person and anyone else. */
export function GET(request: Request) {
  return recordRequest(request, async (uid) =>
    buildJson({ exchanges: await listExchanges(uid) }),
  );
}

/** POST /api/builder/exchanges: open an ask, an application or an agreement. */
export function POST(request: Request) {
  return recordRequest(request, async (uid) => {
    const input = await readBuildBody(request, openExchangeSchema);
    return buildJson({ exchange: await createExchange(uid, input) }, 201);
  });
}
