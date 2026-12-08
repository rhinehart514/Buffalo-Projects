import { createTokenPost } from "./handler";

import { oauthPreflight } from "@/projectRecord/oauth";
import { oauthTokenWiring } from "@/projectRecord/oauthWiring";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = createTokenPost(oauthTokenWiring);

export function OPTIONS(): Response {
  return oauthPreflight();
}
