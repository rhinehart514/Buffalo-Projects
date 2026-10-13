import { handleShippedGet, handleShippedPost } from "./handler";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { addShip, listShips } from "@/shipped/repository";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

export const runtime = "nodejs";

function dependencies(request?: Request) {
  const allowedOrigins = new Set([new URL(getSiteUrl()).origin]);
  if (request && process.env.NODE_ENV !== "production") {
    allowedOrigins.add(new URL(request.url).origin);
  }
  return {
    allowedOrigins,
    enforceRateLimit: (incoming: Request) =>
      enforce("api.shipped-public", ipIdentifier(incoming)),
    listShips,
    addShip: (submission: Parameters<typeof addShip>[0]) => addShip(submission),
    reportError: (message: string, cause: Error | string) =>
      logger.error(message, cause),
  };
}

export function GET() {
  return handleShippedGet(dependencies());
}

export function POST(request: Request) {
  return handleShippedPost(request, dependencies(request));
}
