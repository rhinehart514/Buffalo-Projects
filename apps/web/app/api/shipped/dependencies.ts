import type { ShippedDependencies } from "./handler";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { addFeedback, addShip, listShips } from "@/shipped/repository";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

/** The real wiring for the ship log handlers. */
export function dependencies(request?: Request): ShippedDependencies {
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
    addFeedback: (submission: Parameters<typeof addFeedback>[0]) =>
      addFeedback(submission),
    reportError: (message: string, cause: Error | string) =>
      logger.error(message, cause),
  };
}
