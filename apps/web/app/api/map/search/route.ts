import { createPublicMapSearchHandler } from "./handler";

import { getPublicMapItemsWithPublishedSessions } from "@/composition/publicMap";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { publicSearchJev } from "@/map/publicSearchJev";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 30;

export const POST = createPublicMapSearchHandler({
  enforceRateLimit: async (request) => {
    const generic = await enforceApiRateLimit(request);
    if (!generic.allowed) {
      return generic;
    }
    const response = await enforce(
      "api.map-search-public",
      ipIdentifier(request),
    );
    return response ? { allowed: false, response } : generic;
  },
  getItems: getPublicMapItemsWithPublishedSessions,
  jev: (request) => publicSearchJev(ipIdentifier(request)),
});
