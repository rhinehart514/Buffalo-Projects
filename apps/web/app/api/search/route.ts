import { createQuickFindHandler } from "./handler";

import { getPublicMapItemsWithPublishedSessions } from "@/composition/publicMap";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = createQuickFindHandler({
  rateLimit: enforceApiRateLimit,
  getItems: getPublicMapItemsWithPublishedSessions,
});
