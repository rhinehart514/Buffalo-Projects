import { censusPingSchema } from "@/census/policy";
import { recordCensus } from "@/census/store";
import { proxyAddress } from "@/lib/http/proxyAddress";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

/**
 * POST /api/census: one page view, sent by `navigator.sendBeacon`. Counted in
 * a daily total; no cookie is set and no address is stored.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return new Response(null, { status: 400, headers: NO_STORE });
  }
  const ping = censusPingSchema.safeParse(body);
  if (!ping.success) {
    return new Response(null, { status: 400, headers: NO_STORE });
  }
  try {
    const outcome = await recordCensus(ping.data, request);
    // Production audit line; logger.info is dev-only.
    // eslint-disable-next-line no-console
    console.info(`[census] ${outcome}`);
  } catch (error) {
    console.warn(
      `[census] not counted: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
  return new Response(null, { status: 204, headers: NO_STORE });
}

/**
 * GET /api/census: what this server sees of you, so anyone can check that the
 * count sees real visitors and not the host's proxy: your own address and
 * browser name back to you, and the names (never values) of the headers that
 * arrived. Stores nothing.
 */
export function GET(request: Request) {
  return Response.json(
    {
      yourAddress: proxyAddress(request),
      yourUserAgent: request.headers.get("user-agent"),
      headerNames: [...request.headers.keys()].sort(),
    },
    { headers: NO_STORE },
  );
}
