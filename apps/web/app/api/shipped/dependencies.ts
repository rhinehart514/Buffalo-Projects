import type { ShipIdentity, ShippedDependencies } from "./handler";

import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import {
  enforce,
  GLOBAL_RATE_LIMIT_KEY,
  ipIdentifier,
  type RateLimitClass,
} from "@/lib/rateLimit";
import { getBuilder } from "@/services/domainService";
import { addFeedback, addShip, listShips } from "@/shipped/repository";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

/**
 * The site-wide weekly ceiling. Per-IP limits stop one poster; this stops a
 * crowd of addresses from flooding the board past what a week of ship nights
 * produces.
 */
export async function enforceShippedWeeklyCap(
  kind: "ship" | "feedback",
  check: (
    cls: RateLimitClass,
    identifier: string,
  ) => Promise<Response | null> = enforce,
): Promise<Response | null> {
  const limited = await check(
    kind === "ship"
      ? "api.shipped-global-week"
      : "api.shipped-feedback-global-week",
    GLOBAL_RATE_LIMIT_KEY,
  );
  if (!limited || limited.status !== 429) {
    return limited;
  }
  return Response.json(
    { error: "The ship log is full for this week. Try again next week." },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": limited.headers.get("Retry-After") ?? "3600",
      },
    },
  );
}

/**
 * A ship links to a profile only when the profile is public, so the link
 * never points readers at a page they can't open.
 */
async function identify(request: Request): Promise<ShipIdentity> {
  const subject = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!subject) {
    return { status: "signed-out" };
  }
  const builder = await getBuilder(subject.uid);
  if (
    !builder?.handle ||
    !builder.name?.trim() ||
    isBuilderAccountDisabled(builder) ||
    resolveBuilderPrivacy(builder.privacy) !== "public"
  ) {
    return { status: "not-public" };
  }
  return {
    status: "builder",
    owner: {
      uid: subject.uid,
      handle: builder.handle,
      name: builder.name.trim(),
    },
  };
}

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
    enforceWeeklyCap: (kind) => enforceShippedWeeklyCap(kind),
    listShips,
    identify,
    addShip: (submission, owner) => addShip(submission, owner),
    addFeedback,
    reportError: logger.error,
  };
}
