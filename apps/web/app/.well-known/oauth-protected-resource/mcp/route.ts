import { getSiteUrl } from "@/lib/siteOrigin";
import {
  oauthJson,
  oauthPreflight,
  PUBLIC_MCP_PATH,
  protectedResourceMetadata,
} from "@/projectRecord/oauth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** RFC 9728 for /mcp: the same sign-in as /api/agent/mcp, so one address does both. */
export function GET(): Response {
  return oauthJson(
    protectedResourceMetadata(getSiteUrl(), PUBLIC_MCP_PATH),
    200,
    "public, max-age=3600",
  );
}

export function OPTIONS(): Response {
  return oauthPreflight();
}
