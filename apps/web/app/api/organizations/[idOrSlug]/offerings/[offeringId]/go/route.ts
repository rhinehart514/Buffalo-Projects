import { createOfferingGoHandler } from "./handler";

import { isCountableClick } from "@/adapters/outboundClicks";
import { postedEventPageUrl } from "@/events/organizationRecord";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { createOrganizationOfferings } from "@/organizations/offerings";
export const dynamic = "force-dynamic";

export const GET = createOfferingGoHandler({
  limit: (request) => enforce("api.offering-click", ipIdentifier(request)),
  // A native event has no link out: its own page is where people sign up.
  follow: async (idOrSlug, offeringId, counted) =>
    (await createOrganizationOfferings().follow(
      idOrSlug,
      offeringId,
      counted,
    )) ?? postedEventPageUrl(offeringId),
  isPerson: isCountableClick,
});
