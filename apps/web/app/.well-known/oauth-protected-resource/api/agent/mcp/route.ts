import { getSiteUrl } from "@/lib/siteOrigin";
import {
  oauthJson,
  oauthPreflight,
  protectedResourceMetadata,
} from "@/projectRecord/oauth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** RFC 9728 for the hosted builder MCP: this site issues its tokens. */
export function GET(): Response {
  return oauthJson(
    protectedResourceMetadata(getSiteUrl()),
    200,
    "public, max-age=3600",
  );
}

export function OPTIONS(): Response {
  return oauthPreflight();
}
