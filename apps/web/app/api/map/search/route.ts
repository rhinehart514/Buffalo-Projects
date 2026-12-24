import { createPublicMapSearchHandler } from "./handler";

import { getPublicMapItems } from "@/search/publicMapRead";
import { publicSearchJev } from "@/search/publicSearchJev";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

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
  getItems: getPublicMapItems,
  jev: (request) => publicSearchJev(ipIdentifier(request)),
});
