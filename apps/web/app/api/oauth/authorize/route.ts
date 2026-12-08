import { createDecisionPost } from "./handler";

import { oauthDecisionWiring } from "@/projectRecord/oauthWiring";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = createDecisionPost(oauthDecisionWiring);
