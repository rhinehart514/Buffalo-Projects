import { createRegisterPost } from "./handler";

import { oauthPreflight } from "@/projectRecord/oauth";
import { oauthRegisterWiring } from "@/projectRecord/oauthWiring";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = createRegisterPost(oauthRegisterWiring);

export function OPTIONS(): Response {
  return oauthPreflight();
}
