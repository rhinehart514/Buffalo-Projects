import { recordRequest } from "@/exchanges/http";
import { createAskLink, readAskLink } from "@/exchanges/store";
import { linkOrigin } from "@/lib/http/linkOrigin";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const url = (request: Request, token: string | null) =>
  token ? `${linkOrigin(request)}/q/${token}` : null;

/** GET /api/builder/ask-link: the link people can put questions to you through. */
export function GET(request: Request) {
  return recordRequest(request, async (uid) =>
    buildJson({ url: url(request, await readAskLink(uid)) }),
  );
}

/** POST /api/builder/ask-link: make one, or replace it so the old one stops working. */
export function POST(request: Request) {
  return recordRequest(request, async (uid) =>
    buildJson({ url: url(request, await createAskLink(uid)) }, 201),
  );
}
