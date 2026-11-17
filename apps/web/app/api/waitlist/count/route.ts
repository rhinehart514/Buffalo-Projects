import { createWaitlistCountHandler } from "../handler";

import { enforce, ipIdentifier } from "@/lib/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const readCount = createWaitlistCountHandler({
  limit: (request) => enforce("api.read", ipIdentifier(request)),
});

/**
 * GET /api/waitlist/count: `{ count }`, the real number of people waiting,
 * or null below 25. Public and cached for five minutes.
 */
export function GET(request: Request) {
  return readCount(request);
}
