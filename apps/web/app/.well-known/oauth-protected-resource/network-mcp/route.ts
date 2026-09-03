import {
  networkMcpMetadataResponse,
  networkMcpRouteDependencies,
} from "../../../network-mcp/handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

/**
 * RFC 9728 metadata for the protected network MCP resource. Until an OAuth
 * issuer is configured this intentionally returns a truthful 503 response;
 * advertising a made-up authorization server would make clients send
 * credentials to an authority Buffalo Projects does not control.
 */
export function GET(request: Request): Response {
  return networkMcpMetadataResponse(
    request,
    networkMcpRouteDependencies.oauthAdapter,
  );
}
