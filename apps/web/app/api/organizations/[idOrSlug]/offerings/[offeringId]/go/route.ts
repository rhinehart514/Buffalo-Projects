import { createOfferingGoHandler } from "./handler";

import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { createOrganizationOfferings } from "@/organizations/offerings";
export const dynamic = "force-dynamic";

export const GET = createOfferingGoHandler({
  limit: (request) => enforce("api.offering-click", ipIdentifier(request)),
  follow: (idOrSlug, offeringId) =>
    createOrganizationOfferings().follow(idOrSlug, offeringId),
});
