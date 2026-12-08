import {
  authorizationServerMetadata,
  oauthJson,
  oauthPreflight,
} from "@/projectRecord/oauth";
import { getSiteUrl } from "@/utils/env";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** RFC 8414: how an MCP client signs a person in to the builder MCP. */
export function GET(): Response {
  return oauthJson(
    authorizationServerMetadata(getSiteUrl()),
    200,
    "public, max-age=3600",
  );
}

export function OPTIONS(): Response {
  return oauthPreflight();
}
