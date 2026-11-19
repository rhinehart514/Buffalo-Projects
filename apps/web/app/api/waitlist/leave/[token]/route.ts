import { handleWaitlistLeave, type RouteParams } from "./handler";

import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { enforce, ipIdentifier } from "@/lib/http/rateLimit";
import { getSiteUrl, isProduction } from "@/utils/env";
import { leaveWaitlistById } from "@/waitlist/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/waitlist/leave/:token: leave the line from the email's link. */
export function POST(request: Request, context: RouteParams) {
  return handleWaitlistLeave(request, context, {
    isTrustedOrigin: (incoming) =>
      isTrustedSiteOrigin(incoming, getSiteUrl(), isProduction()),
    // The same budget as the other side of an exchange link answering.
    limit: (incoming) =>
      enforce("api.exchange-link-move", ipIdentifier(incoming)),
    leave: (entryId) => leaveWaitlistById(entryId),
    site: (incoming) =>
      isProduction() ? getSiteUrl() : new URL(incoming.url).origin,
  });
}
