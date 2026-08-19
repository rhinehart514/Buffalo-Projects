import { createPublicMapSearchHandler } from "./handler";

import { getPublicMapItems } from "@/map/data";
import { interpretPublicSearchQuery } from "@/map/publicSearchAi";
import { enforceApiRateLimit } from "@/middleware/rateLimit";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const POST = createPublicMapSearchHandler({
  enforceRateLimit: enforceApiRateLimit,
  getItems: getPublicMapItems,
  interpretQuery: interpretPublicSearchQuery,
});
