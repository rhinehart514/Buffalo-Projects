import { describePublicMcp } from "@/adapters/mcp/manifest";
import { createPublicMcpServer } from "@/adapters/mcp/publicServer";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  const rate = await enforceApiRateLimit(request);
  if (!rate.allowed) {
    return (
      rate.response ?? Response.json({ error: "Rate limited" }, { status: 429 })
    );
  }
  try {
    const manifest = await describePublicMcp(createPublicMcpServer);
    return Response.json(manifest, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        ETag: `"${manifest.revision}"`,
      },
    });
  } catch {
    return Response.json(
      { error: "Public capability metadata is temporarily unavailable" },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }
}
