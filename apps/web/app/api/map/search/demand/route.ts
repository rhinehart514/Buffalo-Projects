import { createSearchDemandBeaconHandler } from "./handler";

import { getPublicMapItemsWithPublishedSessions } from "@/composition/publicMap";
import { checkRateLimit, ipIdentifier } from "@/lib/http/rateLimit";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export const POST = createSearchDemandBeaconHandler({
  admit: async (request) => {
    if (!(await enforceApiRateLimit(request)).allowed) {
      return false;
    }
    return (
      await checkRateLimit("api.search-demand-public", ipIdentifier(request))
    ).allowed;
  },
  getItems: getPublicMapItemsWithPublishedSessions,
});
