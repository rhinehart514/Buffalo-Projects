import { openKernel } from "@/capabilities/all";
import { openApi } from "@/capabilities/openapi";
import { jsonResponse } from "@/lib/http/response";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

export const dynamic = "force-dynamic";

/** GET /api/openapi.json: everything here, for tools that read OpenAPI. */
export function GET(): Response {
  return jsonResponse(openApi(openKernel().list(), PUBLIC_SITE_URL), {
    headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
  });
}
